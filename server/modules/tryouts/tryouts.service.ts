import crypto from 'crypto';
import {
  fromRotationEnum,
  invalidateUserLookupCache,
  prisma,
  resolveApplicationBirthYear,
  toApplicationDto,
  toRotationEnum,
} from '../../config/prisma';
import { invalidateCache } from '../../utils/cache';
import { HttpError } from '../../utils/validation';
import {
  buildMemberClubEntryVietQr,
  formatMemberLevel,
  formatMemberPosition,
  formatMemberTactics,
  sendAdminNotification,
  sendMemberRegistrationEmail,
  sendTryoutInvitationEmail,
  sendTryoutResultEmail,
} from '../../utils/email.service';
import { getTryoutDayInfo } from '../../../src/shared/tryoutEmail';
import { normalizeSkillRank } from '../../../src/shared/skillRanks';
import { isValidVnPhone, normalizeCheckInPhone } from '../../../src/shared/tournaments';
import { resolvePlayerSquads } from '../../../src/types';
import { dispatchGoogleSheetsWebhookAsync } from '../integrations/sheets.service';

type AssignedPlayerLevel = 'SENIOR' | 'JUNIOR' | 'YOUTH';

function resolveAssignedPlayerLevel(requested: unknown, fallback: unknown): AssignedPlayerLevel {
  const raw = String(requested || fallback || 'JUNIOR').trim().toUpperCase();
  if (raw === 'SENIOR' || raw === 'JUNIOR' || raw === 'YOUTH') return raw;
  return 'JUNIOR';
}

export function assertCanRejectApplication(isSuperAdminUser: boolean, ...candidates: unknown[]): void {
  if (isSuperAdminUser) return;
  for (const val of candidates) {
    if (String(val ?? '').trim().toUpperCase() === 'REJECTED') {
      throw new HttpError(403, 'Only SUPERADMIN can reject applications');
    }
  }
}

function deriveLevelFromExperience(experience?: string, birthYear?: number): 'SENIOR' | 'JUNIOR' | 'YOUTH' {
  const exp = (experience || '').toLowerCase();
  if (exp.includes('3+') || exp.includes('senior') || exp.includes('advanced') || exp.includes('trên 3')) {
    return 'SENIOR';
  }
  if (
    exp.includes('< 1') ||
    exp.includes('dưới 1') ||
    exp.includes('beginner') ||
    exp.includes('mới') ||
    exp.includes('6 tháng') ||
    exp.includes('youth') ||
    (birthYear !== undefined && birthYear >= 2010)
  ) {
    return 'YOUTH';
  }
  return 'JUNIOR';
}

async function promoteApplicationToPlayerIfNeeded(tx: any, existing: any): Promise<boolean> {
  if (existing.status === 'APPROVED') return false;
  const resolvedBornYear = resolveApplicationBirthYear(existing);
  await tx.player.create({
    data: {
      id: `p-${crypto.randomUUID()}`,
      fullName: existing.fullName,
      jerseyNumber: existing.desiredJerseyNumber || Math.floor(Math.random() * 50) + 1,
      height: existing.height || 185,
      weight: existing.weight || 75,
      spikeTouch: existing.spikeReach || 325,
      blockTouch: existing.blockReach || 310,
      hometownCountry: existing.hometownCountry || 'Việt Nam',
      countryName: 'Vietnam',
      countryCode: 'VN',
      countryFlag: '🇻🇳',
      bornYear: resolvedBornYear,
      level: existing.level || 'JUNIOR',
      squads: [existing.level || 'JUNIOR'],
      skillRank: normalizeSkillRank(existing.skillRank),
      gender: existing.gender ?? null,
      position: existing.position || 'OH',
      avatarUrl: '',
      bio: `Tân binh DVA gia nhập qua đợt tuyển chọn thành viên 2026. Am hiểu sơ đồ ${fromRotationEnum(existing.rotationKnowledge)}.`,
      joinedYear: new Date().getFullYear(),
    },
  });
  console.log(`[DVA Member Approved] Auto-created player profile for ${existing.fullName} in PostgreSQL!`);
  return true;
}

interface ApprovedSyncResult {
  playerSynced: boolean;
  tournamentSynced: boolean;
  syncedUserId: string | null;
}

const VALID_SYNC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function syncApprovedPlayerFieldsIfNeeded(
  tx: any,
  existing: any,
  patch: {
    fullName?: string;
    zalo?: string;
    gmail?: string;
    level?: AssignedPlayerLevel;
    skillRank?: string | null;
  }
): Promise<ApprovedSyncResult> {
  const result: ApprovedSyncResult = { playerSynced: false, tournamentSynced: false, syncedUserId: null };
  if (existing.status !== 'APPROVED') return result;

  const oldName = String(existing.fullName || '').trim();
  const oldEmail = String(existing.gmail || '').trim().toLowerCase();
  const oldPhone = String(existing.zalo || '').trim();
  const oldNormPhone = normalizeCheckInPhone(oldPhone);

  const nextName = patch.fullName !== undefined ? patch.fullName.trim() : undefined;
  const nextZalo = patch.zalo !== undefined ? patch.zalo.trim() : undefined;
  const nextGmail = patch.gmail !== undefined ? patch.gmail.trim().toLowerCase() : undefined;
  const nameChanged = Boolean(nextName && nextName !== oldName);
  const zaloChanged = nextZalo !== undefined && nextZalo !== oldPhone;
  const gmailChanged = nextGmail !== undefined && nextGmail !== oldEmail;

  const playerUpdateData: Record<string, any> = {};
  if (nameChanged && nextName) playerUpdateData.fullName = nextName;
  if (patch.level !== undefined) playerUpdateData.level = patch.level;
  if (patch.skillRank !== undefined) playerUpdateData.skillRank = patch.skillRank;

  const hasContactUpdate = patch.zalo !== undefined || patch.gmail !== undefined;
  if (Object.keys(playerUpdateData).length === 0 && !hasContactUpdate) return result;

  // 1. Locate linked Player (by old email via User / TournamentCheckIn, old phone via User, or old fullName)
  const playerOr: Record<string, any>[] = [];
  if (oldName) playerOr.push({ fullName: { equals: oldName, mode: 'insensitive' } });
  if (oldEmail) {
    playerOr.push({ user: { email: { equals: oldEmail, mode: 'insensitive' } } });
    playerOr.push({ tournamentCheckIns: { some: { email: { equals: oldEmail, mode: 'insensitive' } } } });
  }
  if (oldPhone) {
    playerOr.push({ user: { phoneNumber: oldPhone } });
    if (oldNormPhone && oldNormPhone !== oldPhone) {
      playerOr.push({ user: { phoneNumber: oldNormPhone } });
    }
  }

  let target: any = null;
  if (playerOr.length > 0) {
    const candidates: any[] = await tx.player.findMany({
      where: { OR: playerOr },
      include: {
        user: { select: { id: true, fullName: true, email: true, phoneNumber: true, role: true } },
        ...(oldEmail
          ? {
              tournamentCheckIns: {
                where: { email: { equals: oldEmail, mode: 'insensitive' } },
                select: { id: true },
                take: 1,
              },
            }
          : {}),
      },
    });
    if (candidates.length === 1) {
      target = candidates[0];
    } else if (candidates.length > 1) {
      const appBornYear = resolveApplicationBirthYear(existing);
      const approvedMs = existing.approvedAt ? new Date(existing.approvedAt).getTime() : null;
      const scoreOf = (p: any): number => {
        let score = 0;
        const uEmail = String(p.user?.email || '').trim().toLowerCase();
        const uPhone = String(p.user?.phoneNumber || '').trim();
        if (oldEmail && uEmail === oldEmail) score += 12;
        if (Array.isArray(p.tournamentCheckIns) && p.tournamentCheckIns.length > 0) score += 10;
        if (oldPhone && (uPhone === oldPhone || (oldNormPhone && normalizeCheckInPhone(uPhone) === oldNormPhone))) score += 8;
        if (approvedMs && p.createdAt && Math.abs(new Date(p.createdAt).getTime() - approvedMs) <= 60_000) score += 6;
        if (appBornYear && p.bornYear === appBornYear) score += 4;
        if (p.position === existing.position) score += 3;
        if (p.level === existing.level) score += 2;
        if (existing.height > 0 && Number(p.height) === Number(existing.height)) score += 2;
        if (existing.desiredJerseyNumber > 0 && Number(p.jerseyNumber) === Number(existing.desiredJerseyNumber)) score += 2;
        return score;
      };
      candidates.sort((a, b) => scoreOf(b) - scoreOf(a));
      target = candidates[0];
    }
  }

  // 2. Update Player (fullName, level/squads, skillRank)
  if (target && Object.keys(playerUpdateData).length > 0) {
    if (patch.level !== undefined) {
      const prevSquads = resolvePlayerSquads(target);
      playerUpdateData.squads =
        prevSquads.length <= 1
          ? [patch.level]
          : [patch.level, ...prevSquads.filter((s) => s !== patch.level)];
    }
    await tx.player.update({ where: { id: target.id }, data: playerUpdateData });
    result.playerSynced = true;
  }

  // 3. Sync linked User (Player.userId -> User.fullName, User.phoneNumber, User.email)
  //    Used by Squad Tournament Check-In prefill & Player<->Application lookup
  if (target?.userId && target.user && (nameChanged || zaloChanged || gmailChanged)) {
    const userPatch: Record<string, any> = {};
    if (nameChanged && nextName && nextName !== target.user.fullName) userPatch.fullName = nextName;
    if (zaloChanged && nextZalo !== String(target.user.phoneNumber || '').trim()) {
      userPatch.phoneNumber = nextZalo || null;
    }
    if (gmailChanged && nextGmail && VALID_SYNC_EMAIL_RE.test(nextGmail)) {
      const curUserEmail = String(target.user.email || '').trim().toLowerCase();
      const canSyncEmail =
        curUserEmail !== nextGmail &&
        (target.user.role === 'PLAYER' || (oldEmail && curUserEmail === oldEmail));
      if (canSyncEmail) {
        const emailOwner = await tx.user.findUnique({ where: { email: nextGmail }, select: { id: true } });
        if (!emailOwner || emailOwner.id === target.userId) {
          userPatch.email = nextGmail;
        }
      }
    }
    if (Object.keys(userPatch).length > 0) {
      await tx.user.update({ where: { id: target.userId }, data: userPatch });
      result.syncedUserId = target.userId;
      result.playerSynced = true;
    }
  }

  // 4. Sync TournamentCheckIn & TournamentPlayer (email flows: Selection/Practice/Match-Day & Ops Batch Emails)
  if (nameChanged || zaloChanged || gmailChanged) {
    const checkInOr: Record<string, any>[] = [];
    if (target) checkInOr.push({ playerId: target.id });
    if (oldEmail && oldName) {
      checkInOr.push({
        playerId: null,
        email: { equals: oldEmail, mode: 'insensitive' },
        fullName: { equals: oldName, mode: 'insensitive' },
        tournament: { status: { in: ['UPCOMING', 'ONGOING'] } },
      });
    }
    if (checkInOr.length > 0) {
      const checkIns: any[] = await tx.tournamentCheckIn.findMany({
        where: { OR: checkInOr },
        select: { id: true, tournamentId: true, fullName: true, phone: true, email: true },
      });
      const normNextPhone = nextZalo !== undefined ? normalizeCheckInPhone(nextZalo) : '';
      const validNextPhone = Boolean(normNextPhone && isValidVnPhone(normNextPhone));
      for (const row of checkIns) {
        const ciPatch: Record<string, any> = {};
        if (nameChanged && nextName && nextName !== row.fullName) ciPatch.fullName = nextName;
        if (gmailChanged && nextGmail && VALID_SYNC_EMAIL_RE.test(nextGmail) && nextGmail !== row.email) {
          ciPatch.email = nextGmail;
        }
        if (zaloChanged && validNextPhone && normNextPhone !== row.phone) {
          const dupPhone = await tx.tournamentCheckIn.findFirst({
            where: { tournamentId: row.tournamentId, phone: normNextPhone, id: { not: row.id } },
            select: { id: true },
          });
          if (!dupPhone) ciPatch.phone = normNextPhone;
        }
        if (Object.keys(ciPatch).length > 0) {
          await tx.tournamentCheckIn.update({ where: { id: row.id }, data: ciPatch });
          result.tournamentSynced = true;
        }
      }
    }

    const tpOr: Record<string, any>[] = [];
    if (target) tpOr.push({ linkedPlayerId: target.id });
    if (oldEmail && oldName) {
      tpOr.push({
        linkedPlayerId: null,
        email: { equals: oldEmail, mode: 'insensitive' },
        fullName: { equals: oldName, mode: 'insensitive' },
        tournament: { status: { in: ['UPCOMING', 'ONGOING'] } },
      });
    }
    if (tpOr.length > 0) {
      const tpPatch: Record<string, any> = {};
      if (nameChanged && nextName) tpPatch.fullName = nextName;
      if (zaloChanged && nextZalo !== undefined) tpPatch.phone = nextZalo || null;
      if (gmailChanged && nextGmail !== undefined) tpPatch.email = nextGmail || null;
      if (Object.keys(tpPatch).length > 0) {
        const tpRes = await tx.tournamentPlayer.updateMany({ where: { OR: tpOr }, data: tpPatch });
        if ((tpRes?.count ?? 0) > 0) result.tournamentSynced = true;
      }
    }
  }

  return result;
}

export async function listApplications(includeSensitive: boolean) {
  const dbApps = await prisma.memberApplication.findMany({ orderBy: { createdAt: 'desc' } });
  return dbApps.map((a) => toApplicationDto(a, includeSensitive));
}

export async function registerApplication(data: Record<string, any>, isTryoutPage: boolean) {
  const resolvedDob = data.dob || (data.birthYear ? `${data.birthYear}-01-01` : '');
  if (!resolvedDob) {
    throw new HttpError(400, 'Date of birth or birth year is required.');
  }

  const spikeNum = Number(data.spikeReach ?? 0);
  const blockNum = Number(data.blockReach ?? 0);
  if (spikeNum > 0 && blockNum > 0 && spikeNum <= blockNum) {
    throw new HttpError(
      400,
      'Tầm đập bóng (spikeReach) phải luôn lớn hơn tầm chắn bóng (blockReach).'
    );
  }

  const resolvedLevel = data.level || deriveLevelFromExperience(data.experience, data.birthYear);
  const resolvedRotation =
    data.rotationKnowledge || (resolvedLevel === 'SENIOR' ? '5-1' : resolvedLevel === 'YOUTH' ? 'BEGINNER' : '4-2');

  const appId = `app-${crypto.randomUUID()}`;
  const created = await prisma.memberApplication.create({
    data: {
      id: appId,
      fullName: data.fullName,
      dob: resolvedDob,
      position: data.position,
      hometownCountry: data.hometownCountry || 'Hà Nội',
      desiredJerseyNumber: data.desiredJerseyNumber ?? 0,
      level: resolvedLevel,
      gender: data.gender ?? null,
      height: data.height,
      weight: data.weight ?? 0,
      spikeReach: data.spikeReach ?? 0,
      blockReach: data.blockReach ?? 0,
      gmail: data.gmail,
      instagram: data.instagram || 'None',
      zalo: data.zalo,
      rotationKnowledge: toRotationEnum(resolvedRotation),
      status: 'PENDING',
      paymentStatus: 'PENDING',
      experience: data.experience || null,
      preferredDays: data.preferredDays || null,
    },
  });

  const dto = toApplicationDto(created, true);
  const clubEntryQr = buildMemberClubEntryVietQr(dto.fullName, dto.zalo || '', dto.entryFee ?? 100000);

  // Decouple all external I/O (Google Sheets webhook + Resend emails) onto the next tick
  // so the HTTP response returns immediately after PostgreSQL persistence (< 1s)
  // and no email/webhook exception can ever fail or delay the customer's registration.
  setImmediate(() => {
    try {
      const memberSheetPayload = {
        'Họ và tên': dto.fullName,
        'Ngày sinh': dto.dob,
        'Vị trí': dto.position,
        'Cấp độ':
          dto.level === 'SENIOR'
            ? 'Senior (Advanced, 3+ yrs)'
            : dto.level === 'JUNIOR'
              ? 'Junior (Intermediate)'
              : 'Youth',
        'Số áo mong muốn': dto.desiredJerseyNumber,
        'Chiều cao (cm)': dto.height,
        'Cân nặng (kg)': dto.weight,
        'Bật đập (cm)': dto.spikeReach,
        'Bật chắn (cm)': dto.blockReach,
        'Số Zalo': dto.zalo,
        Email: dto.gmail || '',
        Instagram: dto.instagram || 'None',
        'Chiến thuật 5-1': dto.rotationKnowledge,
        'Quê quán': dto.hometownCountry,
        'Thời gian gửi': new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }),
        'Giới tính': dto.gender === 'MALE' ? 'Nam' : dto.gender === 'FEMALE' ? 'Nữ' : '',
      };
      dispatchGoogleSheetsWebhookAsync('Member_Registrations', 'TuyenThanhVien', memberSheetPayload);

      const memberEmail = (dto.gmail || '').trim();
      if (memberEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberEmail)) {
        sendMemberRegistrationEmail({
          id: dto.id,
          passId: dto.id,
          fullName: dto.fullName,
          dob: dto.dob,
          gender: dto.gender ?? null,
          position: dto.position,
          level: dto.level,
          desiredJerseyNumber: dto.desiredJerseyNumber,
          height: dto.height,
          weight: dto.weight,
          spikeReach: dto.spikeReach,
          blockReach: dto.blockReach,
          gmail: dto.gmail || '',
          zalo: dto.zalo || '',
          instagram: dto.instagram,
          rotationKnowledge: dto.rotationKnowledge,
          hometownCountry: dto.hometownCountry,
          experience: dto.experience,
          preferredDays: dto.preferredDays,
          entryFee: clubEntryQr.amount,
          transferContent: clubEntryQr.transferContent,
          vietqrUrl: clubEntryQr.vietqrUrl,
        }).catch((mailError: any) => {
          console.error('[Email Service Warning] Gửi mail thất bại cho:', memberEmail, mailError?.message || mailError);
        });
      }

      const jerseyDisplay =
        dto.desiredJerseyNumber !== undefined && dto.desiredJerseyNumber !== null && dto.desiredJerseyNumber > 0
          ? `#${dto.desiredJerseyNumber}`
          : 'Chưa chọn';
      const paymentStatusLabel =
        dto.paymentStatus === 'PAID'
          ? 'PAID (Đã thanh toán)'
          : dto.paymentStatus === 'FREE'
            ? 'FREE (Miễn phí)'
            : 'PENDING (Chờ đối soát)';
      const reachDisplay =
        dto.spikeReach || dto.blockReach
          ? `Đập: ${dto.spikeReach || 0}cm | Chắn: ${dto.blockReach || 0}cm`
          : null;

      sendAdminNotification({
        type: 'MEMBER',
        title: isTryoutPage ? 'Đăng Ký Try-Out CLB DVA' : 'Đăng Ký Thành Viên CLB (Phí 100k)',
        code: dto.id,
        customerName: dto.fullName,
        phone: dto.zalo || '',
        email: dto.gmail || undefined,
        amount: clubEntryQr.amount,
        transferContent: clubEntryQr.transferContent,
        details: [
          { label: 'Trạng thái phí', value: paymentStatusLabel },
          { label: 'Vị trí', value: formatMemberPosition(dto.position || 'N/A') },
          { label: 'Số áo mong muốn', value: jerseyDisplay },
          { label: 'Cấp độ', value: formatMemberLevel(dto.level) },
          { label: 'Giới tính', value: dto.gender === 'MALE' ? 'Nam' : dto.gender === 'FEMALE' ? 'Nữ' : null },
          {
            label: 'Chiều cao / Cân nặng',
            value: `${dto.height}cm${dto.weight ? ` / ${dto.weight}kg` : ''}`,
          },
          { label: 'Tầm bật', value: reachDisplay },
          { label: 'Chiến thuật', value: formatMemberTactics(dto.rotationKnowledge) },
          { label: 'Kinh nghiệm', value: dto.experience || null },
          { label: 'Ngày mong muốn', value: dto.preferredDays || null },
          { label: 'Quê quán', value: dto.hometownCountry || 'N/A' },
        ],
      }).catch((err) => console.error('[Admin Alert Error - Member Application]:', err?.message || err));
    } catch (sideEffectErr: any) {
      console.error('[Registration Post-Save Side-Effect Error]:', sideEffectErr?.message || sideEffectErr);
    }
  });

  return {
    ...dto,
    transferContent: clubEntryQr.transferContent,
    vietqrUrl: clubEntryQr.vietqrUrl,
  };
}

export async function updateApplicationStatus(
  id: string,
  input: { status: string; reviewNotes?: string; entryFee?: number; skillRank?: string | null },
  isSuperAdminUser: boolean
) {
  assertCanRejectApplication(isSuperAdminUser, input.status);
  if (!isSuperAdminUser && input.status === 'APPROVED') {
    throw new HttpError(
      403,
      'Direct priority approval is restricted to SUPERADMIN. Use the Evaluation Scorecard to evaluate candidates.'
    );
  }
  const existing = await prisma.memberApplication.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Application not found');

  const resolvedSkillRank =
    input.skillRank !== undefined ? normalizeSkillRank(input.skillRank) : normalizeSkillRank(existing.skillRank);

  const existingPay = String(existing.paymentStatus || 'PENDING').toUpperCase();
  const resolvedFee =
    isSuperAdminUser && input.entryFee !== undefined
      ? input.entryFee
      : existingPay === 'FREE'
        ? 0
        : (existing.entryFee ?? 100000);

  let promoted = false;
  const updated = await prisma.$transaction(async (tx) => {
    const appUpdated = await tx.memberApplication.update({
      where: { id },
      data: {
        status: input.status as any,
        ...(input.skillRank !== undefined ? { skillRank: resolvedSkillRank } : {}),
        ...(input.reviewNotes ? { reviewNotes: input.reviewNotes } : {}),
        ...(input.status === 'APPROVED'
          ? { approvedAt: existing.approvedAt ?? new Date(), entryFee: resolvedFee }
          : { approvedAt: null }),
      },
    });
    if (input.status === 'APPROVED') {
      promoted = await promoteApplicationToPlayerIfNeeded(tx, { ...existing, skillRank: resolvedSkillRank });
    }
    return appUpdated;
  });

  if (promoted) {
    invalidateCache(['players', 'home']);
  }

  return {
    application: toApplicationDto(updated, isSuperAdminUser),
    promotedPlayer: input.status === 'APPROVED' && (promoted || existing.status === 'APPROVED'),
  };
}

export async function updateTryoutApplication(
  id: string,
  input: {
    fullName?: string; name?: string; phone?: string; zalo?: string;
    email?: string; gmail?: string; instagram?: string;
    level?: string; skillRank?: string | null;
    status?: string; conclusion?: string; outcome?: string;
    reviewNotes?: string; coachNotes?: string; entryFee?: number;
  },
  isSuperAdminUser: boolean
) {
  const requestedFullName = input.fullName ?? input.name;
  const requestedZalo = input.zalo ?? input.phone;
  const requestedGmail = input.gmail ?? input.email;
  const requestedInstagram = input.instagram;
  if (!isSuperAdminUser && [requestedFullName, requestedZalo, requestedGmail, requestedInstagram].some((v) => v !== undefined)) {
    throw new HttpError(403, 'Only SUPERADMIN can edit applicant info.');
  }

  const targetStatus = input.status ?? input.conclusion ?? input.outcome;
  assertCanRejectApplication(isSuperAdminUser, input.status, input.conclusion, input.outcome);

  if (!isSuperAdminUser && targetStatus === 'APPROVED') {
    throw new HttpError(
      403,
      'Direct priority approval is restricted to SUPERADMIN. Use the Evaluation Scorecard to evaluate candidates.'
    );
  }
  if (!isSuperAdminUser && input.entryFee !== undefined) {
    throw new HttpError(403, 'Only SUPERADMIN can perform this action.');
  }

  const existing = await prisma.memberApplication.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Application not found');

  const trimmedFullName = requestedFullName !== undefined ? requestedFullName.trim() : undefined;
  if (trimmedFullName !== undefined && trimmedFullName.length === 0) {
    throw new HttpError(400, 'fullName cannot be empty.');
  }
  const trimmedZalo = requestedZalo !== undefined ? requestedZalo.trim() : undefined;
  const trimmedGmail = requestedGmail !== undefined ? requestedGmail.trim().toLowerCase() : undefined;
  if (trimmedGmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedGmail)) {
    throw new HttpError(400, 'Invalid email format.');
  }
  const trimmedInstagram = requestedInstagram !== undefined ? requestedInstagram.trim() : undefined;
  const nextFullName = trimmedFullName ?? existing.fullName;

  const nextLevel =
    input.level !== undefined ? resolveAssignedPlayerLevel(input.level, existing.level) : existing.level;
  const nextSkillRank =
    input.skillRank !== undefined ? normalizeSkillRank(input.skillRank) : normalizeSkillRank(existing.skillRank);

  const existingPay = String(existing.paymentStatus || 'PENDING').toUpperCase();
  const resolvedFee =
    isSuperAdminUser && input.entryFee !== undefined
      ? input.entryFee
      : existingPay === 'FREE'
        ? 0
        : (existing.entryFee ?? 100000);

  let promoted = false;
  let syncResult: ApprovedSyncResult = { playerSynced: false, tournamentSynced: false, syncedUserId: null };
  const updated = await prisma.$transaction(async (tx) => {
    const updateData: Record<string, any> = {};
    if (isSuperAdminUser && trimmedFullName !== undefined) updateData.fullName = trimmedFullName;
    if (isSuperAdminUser && trimmedZalo !== undefined) updateData.zalo = trimmedZalo;
    if (isSuperAdminUser && trimmedGmail !== undefined) updateData.gmail = trimmedGmail;
    if (isSuperAdminUser && trimmedInstagram !== undefined) updateData.instagram = trimmedInstagram;
    if (input.level !== undefined) updateData.level = nextLevel;
    if (input.skillRank !== undefined) updateData.skillRank = nextSkillRank;
    if (input.reviewNotes !== undefined) updateData.reviewNotes = input.reviewNotes;
    if (input.coachNotes !== undefined) updateData.coachNotes = input.coachNotes;
    if (isSuperAdminUser && input.entryFee !== undefined) updateData.entryFee = input.entryFee;

    if (targetStatus !== undefined) {
      updateData.status = targetStatus as any;
      if (targetStatus === 'APPROVED') {
        updateData.approvedAt = existing.approvedAt ?? new Date();
        updateData.entryFee = resolvedFee;
      } else {
        updateData.approvedAt = null;
      }
    }

    const appUpdated = await tx.memberApplication.update({
      where: { id },
      data: updateData,
    });

    if (targetStatus === 'APPROVED') {
      promoted = await promoteApplicationToPlayerIfNeeded(tx, {
        ...existing,
        fullName: nextFullName,
        level: nextLevel,
        skillRank: nextSkillRank,
      });
    }
    if (
      !promoted &&
      (trimmedFullName !== undefined ||
        trimmedZalo !== undefined ||
        trimmedGmail !== undefined ||
        input.level !== undefined ||
        input.skillRank !== undefined)
    ) {
      syncResult = await syncApprovedPlayerFieldsIfNeeded(tx, existing, {
        ...(isSuperAdminUser && trimmedFullName !== undefined ? { fullName: nextFullName } : {}),
        ...(isSuperAdminUser && trimmedZalo !== undefined ? { zalo: trimmedZalo } : {}),
        ...(isSuperAdminUser && trimmedGmail !== undefined ? { gmail: trimmedGmail } : {}),
        ...(input.level !== undefined ? { level: nextLevel } : {}),
        ...(input.skillRank !== undefined ? { skillRank: nextSkillRank } : {}),
      });
    }
    return appUpdated;
  });

  if (syncResult.syncedUserId) {
    invalidateUserLookupCache(syncResult.syncedUserId);
  }
  const cacheTags: string[] = [];
  if (promoted || syncResult.playerSynced) cacheTags.push('players', 'home');
  if (syncResult.tournamentSynced) cacheTags.push('tournaments');
  if (cacheTags.length > 0) {
    invalidateCache(cacheTags);
  }

  return toApplicationDto(updated, isSuperAdminUser);
}

export async function updateApplicationEntryFee(id: string, entryFee: number) {
  const existing = await prisma.memberApplication.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'Application not found');
  const updated = await prisma.memberApplication.update({
    where: { id },
    data: { entryFee },
  });
  return toApplicationDto(updated, true);
}

export async function updateApplicationPaymentStatus(id: string, paymentStatus: 'PENDING' | 'PAID' | 'FREE') {
  const existing = await prisma.memberApplication.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Application not found');

  const now = new Date();
  if (paymentStatus === 'PENDING') {
    const restoredFee = existing.entryFee > 0 ? existing.entryFee : 100000;
    const updated = await prisma.memberApplication.update({
      where: { id },
      data: { paymentStatus: 'PENDING', paidAt: null, entryFee: restoredFee },
    });
    return toApplicationDto(updated, true);
  }

  const nextEntryFee = paymentStatus === 'FREE' ? 0 : existing.entryFee > 0 ? existing.entryFee : 100000;
  const updated = await prisma.memberApplication.update({
    where: { id },
    data: {
      paymentStatus,
      paidAt: existing.paidAt ?? now,
      entryFee: nextEntryFee,
    },
  });
  return toApplicationDto(updated, true);
}

export async function evaluateApplication(
  id: string,
  input: { scores: any; coachNotes?: string; status: 'APPROVED' | 'RETEST' | 'REJECTED'; level?: string; skillRank?: string | null },
  actor: { fullName?: string; role?: string },
  isSuperAdminUser: boolean
) {
  assertCanRejectApplication(isSuperAdminUser, input.status);
  const existing = await prisma.memberApplication.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Application not found');

  const resolvedLevel = resolveAssignedPlayerLevel(input.level, existing.level);
  const resolvedSkillRank =
    input.skillRank !== undefined ? normalizeSkillRank(input.skillRank) : normalizeSkillRank(existing.skillRank);
  const now = new Date();
  const scoresPayload = {
    ...input.scores,
    evaluatedBy: actor.fullName || actor.role || 'Coach',
    evaluatedAt: now.toISOString(),
  };

  let promoted = false;
  let playerSynced = false;
  const updated = await prisma.$transaction(async (tx) => {
    const appUpdated = await tx.memberApplication.update({
      where: { id },
      data: {
        level: resolvedLevel,
        ...(input.skillRank !== undefined ? { skillRank: resolvedSkillRank } : {}),
        evaluationScores: scoresPayload as any,
        coachNotes: input.coachNotes !== undefined ? input.coachNotes : existing.coachNotes,
        status: input.status,
        ...(input.status === 'APPROVED' ? { approvedAt: existing.approvedAt ?? now } : { approvedAt: null }),
      },
    });
    if (input.status === 'APPROVED') {
      promoted = await promoteApplicationToPlayerIfNeeded(tx, {
        ...existing,
        level: resolvedLevel,
        skillRank: resolvedSkillRank,
      });
      if (!promoted) {
        const synced = await syncApprovedPlayerFieldsIfNeeded(tx, existing, {
          level: resolvedLevel,
          ...(input.skillRank !== undefined ? { skillRank: resolvedSkillRank } : {}),
        });
        playerSynced = synced.playerSynced;
      }
    }
    return appUpdated;
  });

  if (promoted || playerSynced) {
    invalidateCache(['players', 'home']);
  }
  return toApplicationDto(updated, isSuperAdminUser);
}

export async function sendTryoutEmail(
  id: string,
  body: Record<string, any>,
  kind: 'SCHEDULE' | 'RESULT',
  actor: { fullName?: string; role?: string },
  isSuperAdminUser: boolean
) {
  const existing = await prisma.memberApplication.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Application not found');

  const resolvedRecipient =
    isSuperAdminUser && body.toEmail && body.toEmail.trim()
      ? body.toEmail.trim().toLowerCase()
      : (existing.gmail || '').trim().toLowerCase();

  if (!resolvedRecipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedRecipient)) {
    throw new HttpError(400, 'Ứng viên chưa có địa chỉ email hợp lệ trong hệ thống.');
  }

  const now = new Date();

  if (kind === 'SCHEDULE') {
    if (existing.status === 'APPROVED') {
      throw new HttpError(400, 'Hồ sơ đã được APPROVED — không cần gửi lịch hẹn Try-Out.');
    }

    const date = body.date;
    const timeSlot = (body.timeSlot || '').trim();
    const notes = body.notes || '';
    if (!date || !timeSlot) {
      throw new HttpError(400, 'Vui lòng chọn ngày và khung giờ hẹn Try-Out.');
    }

    const dayInfo = getTryoutDayInfo(date);
    if (!dayInfo.valid) {
      throw new HttpError(400, 'Ngày hẹn Try-Out không hợp lệ.');
    }

    const mailResult = await sendTryoutInvitationEmail({
      applicationId: existing.id,
      fullName: existing.fullName,
      position: existing.position,
      level: existing.level,
      phone: existing.zalo,
      toEmail: resolvedRecipient,
      date,
      timeSlot,
      notes,
      paymentStatus: existing.paymentStatus || 'PENDING',
    });

    const prevHistory = Array.isArray(existing.scheduleHistory) ? existing.scheduleHistory : [];
    const nextEntry = {
      date,
      dayLabel: dayInfo.combinedLabel,
      timeSlot,
      notes,
      toEmail: resolvedRecipient,
      sentAt: now.toISOString(),
      sentBy: actor.fullName || actor.role || 'Admin',
      emailSent: mailResult.sent,
    };

    const scheduledAtDate = new Date(`${date}T00:00:00+07:00`);
    const updated = await prisma.memberApplication.update({
      where: { id },
      data: {
        status: 'SCHEDULED',
        scheduledAt: Number.isNaN(scheduledAtDate.getTime()) ? now : scheduledAtDate,
        scheduledDate: date,
        scheduledDayLabel: dayInfo.combinedLabel,
        scheduledTime: timeSlot,
        scheduledNotes: notes || null,
        scheduledEmailSentAt: now,
        scheduleHistory: [nextEntry, ...prevHistory].slice(0, 20) as any,
      },
    });

    return {
      success: true,
      emailSent: mailResult.sent,
      emailError: mailResult.error,
      message: mailResult.sent
        ? isSuperAdminUser
          ? `Đã gửi thư mời Try-Out tới ${resolvedRecipient} (${dayInfo.viDay} ${dayInfo.formattedDate} · ${timeSlot}).`
          : `Đã gửi thư mời Try-Out cho ${existing.fullName} (${dayInfo.viDay} ${dayInfo.formattedDate} · ${timeSlot}).`
        : `Đã lưu lịch hẹn Try-Out cho ${existing.fullName} (Email chưa gửi được: ${mailResult.error || 'Chưa cấu hình Resend'}).`,
      application: toApplicationDto(updated, isSuperAdminUser),
    };
  }

  // kind === 'RESULT'
  const requestedOutcome = body.outcome as 'APPROVED' | 'REJECTED' | undefined;
  const resolvedOutcome: 'APPROVED' | 'REJECTED' | null =
    requestedOutcome ||
    (existing.status === 'APPROVED' || existing.status === 'REJECTED' ? existing.status : null);

  assertCanRejectApplication(isSuperAdminUser, requestedOutcome, resolvedOutcome);

  if (!resolvedOutcome) {
    throw new HttpError(400, 'Vui lòng chấm điểm hoặc chọn kết luận (APPROVED / REJECTED) trước khi gửi mail kết quả.');
  }

  const resolvedLevel = resolveAssignedPlayerLevel(body.level, existing.level);
  const resolvedSkillRank =
    body.skillRank !== undefined ? normalizeSkillRank(body.skillRank) : normalizeSkillRank(existing.skillRank);
  const resolvedScores =
    body.scores ||
    (existing.evaluationScores && typeof existing.evaluationScores === 'object'
      ? (existing.evaluationScores as any)
      : null);
  const resolvedCoachNotes = body.coachNotes !== undefined ? body.coachNotes : existing.coachNotes ?? '';

  const scoresWithMeta = body.scores
    ? {
        ...body.scores,
        evaluatedBy: actor.fullName || actor.role || 'Coach',
        evaluatedAt: now.toISOString(),
      }
    : existing.evaluationScores;

  const mailResult = await sendTryoutResultEmail({
    applicationId: existing.id,
    fullName: existing.fullName,
    position: existing.position,
    level: resolvedLevel,
    toEmail: resolvedRecipient,
    outcome: resolvedOutcome,
    scores: resolvedScores,
    coachNotes: resolvedCoachNotes,
  });

  const prevResHistory = Array.isArray(existing.resultEmailHistory) ? existing.resultEmailHistory : [];
  const nextResEntry = {
    outcome: resolvedOutcome,
    level: resolvedLevel,
    coachNotes: resolvedCoachNotes,
    toEmail: resolvedRecipient,
    sentAt: now.toISOString(),
    sentBy: actor.fullName || actor.role || 'Admin',
    emailSent: mailResult.sent,
  };

  let promoted = false;
  let playerSynced = false;
  const updated = await prisma.$transaction(async (tx) => {
    const appUpdated = await tx.memberApplication.update({
      where: { id },
      data: {
        level: resolvedLevel,
        ...(body.skillRank !== undefined ? { skillRank: resolvedSkillRank } : {}),
        status: resolvedOutcome,
        ...(scoresWithMeta ? { evaluationScores: scoresWithMeta as any } : {}),
        ...(resolvedCoachNotes !== undefined ? { coachNotes: resolvedCoachNotes || null } : {}),
        ...(resolvedOutcome === 'APPROVED' ? { approvedAt: existing.approvedAt ?? now } : { approvedAt: null }),
        resultEmailSentAt: now,
        resultEmailHistory: [nextResEntry, ...prevResHistory].slice(0, 20) as any,
      },
    });
    if (resolvedOutcome === 'APPROVED') {
      promoted = await promoteApplicationToPlayerIfNeeded(tx, {
        ...existing,
        level: resolvedLevel,
        skillRank: resolvedSkillRank,
      });
      if (!promoted) {
        const synced = await syncApprovedPlayerFieldsIfNeeded(tx, existing, {
          level: resolvedLevel,
          ...(body.skillRank !== undefined ? { skillRank: resolvedSkillRank } : {}),
        });
        playerSynced = synced.playerSynced;
      }
    }
    return appUpdated;
  });

  if (promoted || playerSynced) {
    invalidateCache(['players', 'home']);
  }

  return {
    success: true,
    emailSent: mailResult.sent,
    emailError: mailResult.error,
    message: mailResult.sent
      ? isSuperAdminUser
        ? `Đã gửi email kết quả (${resolvedOutcome}) tới ${resolvedRecipient}.`
        : `Đã gửi email kết quả (${resolvedOutcome}) cho ${existing.fullName} thành công!`
      : `Đã lưu kết quả ${resolvedOutcome} cho ${existing.fullName} (Email chưa gửi được: ${mailResult.error || 'Chưa cấu hình Resend'}).`,
    application: toApplicationDto(updated, isSuperAdminUser),
  };
}

export async function deleteApplication(id: string) {
  const existing = await prisma.memberApplication.findUnique({ where: { id }, select: { id: true } });
  if (existing) await prisma.memberApplication.delete({ where: { id } });
  return { success: true, message: 'Application deleted' };
}
