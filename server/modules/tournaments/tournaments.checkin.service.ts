import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { invalidateCache } from '../../utils/cache';
import { HttpError } from '../../utils/validation';
import { sendTournamentSelectionResultEmail } from '../../utils/email.service';
import {
  POSITION_QUOTA_ORDER,
  buildPositionMatrix,
  calculatePerPlayerFee,
  formatTournamentScheduleDisplay,
  isCheckInDeadlinePassed,
  isValidVnPhone,
  normalizeCheckInPhone,
  normalizePositionQuotas,
  type TournamentMailTemplate,
} from '../../../src/shared/tournaments';
import {
  countryCodeToFlagEmoji,
  resolvePlayerSquads,
  type PlayerGender,
  type PlayerLevel,
  type PublicCheckInAttendee,
  type PublicCheckInSquadOption,
  type SkillRank,
  type TournamentCheckIn,
  type TournamentCheckInAdminResponse,
  type TournamentCheckInBatchNotifyResult,
  type TournamentCheckInNotifyResult,
  type TournamentCheckInPublicResponse,
  type TournamentCheckInStatus,
  type TournamentCheckInSubmitResponse,
  type TournamentGenderRestriction,
  type TournamentMode,
  type TournamentStatus,
  type VolleyballPosition,
} from '../../../src/types';

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeStatus(raw: unknown): TournamentCheckInStatus {
  if (raw === 'SELECTED' || raw === 'RESERVE' || raw === 'REJECTED' || raw === 'PENDING') {
    return raw;
  }
  return 'PENDING';
}

function toAdminCheckInDto(row: any): TournamentCheckIn {
  return {
    id: row.id,
    tournamentId: row.tournamentId,
    playerId: row.playerId ?? null,
    isGuest: row.playerId == null,
    fullName: row.fullName,
    birthYear: Number(row.birthYear),
    gender: (row.gender === 'FEMALE' ? 'FEMALE' : 'MALE') as PlayerGender,
    position: row.position as VolleyballPosition,
    skillRank: row.skillRank as SkillRank,
    spikeTouch: row.spikeTouch !== null && row.spikeTouch !== undefined ? Number(row.spikeTouch) : null,
    blockTouch: row.blockTouch !== null && row.blockTouch !== undefined ? Number(row.blockTouch) : null,
    jerseyNumber: row.jerseyNumber !== null && row.jerseyNumber !== undefined ? Number(row.jerseyNumber) : null,
    avatarUrl: row.player?.avatarUrl?.trim() || null,
    countryCode: row.player?.countryCode?.trim()?.toUpperCase() || null,
    isCaptain: Boolean(row.player?.isCaptain),
    phone: row.phone,
    email: row.email,
    status: normalizeStatus(row.status),
    note: row.note ?? null,
    isPaid: Boolean(row.isPaid),
    paidAt: row.paidAt instanceof Date ? row.paidAt.toISOString() : row.paidAt ?? null,
    notifiedAt: row.notifiedAt instanceof Date ? row.notifiedAt.toISOString() : row.notifiedAt ?? null,
    notifiedStatus: row.notifiedStatus ? normalizeStatus(row.notifiedStatus) : null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

function toPublicAttendeeDto(row: {
  id: string;
  playerId: string | null;
  fullName: string;
  position: string;
  jerseyNumber: number | null;
  birthYear?: number | null;
  gender?: string | null;
  skillRank?: string | null;
  spikeTouch?: number | null;
  blockTouch?: number | null;
  player?: {
    avatarUrl: string | null;
    skillRank: string | null;
    countryCode?: string | null;
    countryFlag?: string | null;
    countryName?: string | null;
    hometownCountry?: string | null;
    height?: number | null;
    joinedYear?: number | null;
    bio?: string | null;
    isCaptain?: boolean | null;
    level?: string | null;
  } | null;
}): PublicCheckInAttendee {
  const rawCode = row.player?.countryCode?.trim().toUpperCase();
  const countryCode = rawCode && /^[A-Z]{2}$/.test(rawCode) ? rawCode : null;
  const countryFlag = countryCode
    ? row.player?.countryFlag?.trim() || countryCodeToFlagEmoji(countryCode)
    : null;
  return {
    id: row.id,
    fullName: row.fullName,
    position: row.position as VolleyballPosition,
    jerseyNumber: row.jerseyNumber !== null && row.jerseyNumber !== undefined ? Number(row.jerseyNumber) : null,
    isGuest: row.playerId == null,
    avatarUrl: row.player?.avatarUrl?.trim() || null,
    skillRank: (row.skillRank || row.player?.skillRank || null) as SkillRank | null,
    countryCode,
    countryFlag,
    countryName: row.player?.countryName ?? null,
    hometownCountry: row.player?.hometownCountry ?? null,
    birthYear: row.birthYear ?? null,
    gender: row.gender === 'MALE' || row.gender === 'FEMALE' ? (row.gender as PlayerGender) : null,
    height: row.player?.height != null ? Number(row.player.height) : null,
    spikeTouch: row.spikeTouch != null ? Number(row.spikeTouch) : null,
    blockTouch: row.blockTouch != null ? Number(row.blockTouch) : null,
    joinedYear: row.player?.joinedYear ?? null,
    bio: row.player?.bio ?? null,
    isCaptain: Boolean(row.player?.isCaptain),
    level: (row.player?.level as PlayerLevel | null) ?? null,
  };
}

/**
 * Public open-application view payload:
 * - Returns target quotas & applicant counts per position
 * - Returns takenJerseyNumbers so UI can warn immediately on duplicate jersey numbers
 * - Returns unified attendee roster (STRICTLY strips email, phone, note, isPaid, and internal selection status)
 * - Returns active Squad picker with hasAccountEmail / hasAccountPhone booleans only
 */
export async function getPublicTournamentCheckIn(
  slugOrId: string
): Promise<TournamentCheckInPublicResponse | null> {
  const tournament = await prisma.tournament.findFirst({
    where: {
      OR: [{ id: slugOrId }, { slug: slugOrId }],
      isActive: true,
      status: { not: 'CANCELLED' },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      subtitle: true,
      mode: true,
      status: true,
      startDate: true,
      endDate: true,
      startTime: true,
      endTime: true,
      location: true,
      mapsUrl: true,
      registrationDeadline: true,
      registrationDeadlineTime: true,
      isRegistrationOpen: true,
      isRosterLocked: true,
      genderRestriction: true,
      positionQuotas: true,
      entryFeePerTeam: true,
      feePerPlayer: true,
      maxTeams: true,
      maxSquadSize: true,
      groupSetFormat: true,
      knockoutSetFormat: true,
      rulesPosterUrl: true,
      timelinePosterUrl: true,
    },
  });

  if (!tournament) return null;

  const positionQuotas = normalizePositionQuotas(tournament.positionQuotas);
  const genderRestriction: TournamentGenderRestriction =
    tournament.genderRestriction === 'FEMALE' || tournament.genderRestriction === 'MALE'
      ? tournament.genderRestriction
      : 'ALL';
  const checkInEnabled = tournament.mode === 'PARTICIPATING' && positionQuotas !== null;
  const isExpired = isCheckInDeadlinePassed(
    tournament.registrationDeadline,
    tournament.registrationDeadlineTime
  );
  const canSubmit =
    checkInEnabled &&
    tournament.isRegistrationOpen &&
    !tournament.isRosterLocked &&
    tournament.status === 'UPCOMING' &&
    !isExpired;

  // Public query selects status to partition officialRoster / reserveRoster and compute selectedCount (never exposed on attendees)
  const [checkIns, players] = await Promise.all([
    prisma.tournamentCheckIn.findMany({
      where: { tournamentId: tournament.id },
      select: {
        id: true,
        playerId: true,
        fullName: true,
        position: true,
        jerseyNumber: true,
        birthYear: true,
        gender: true,
        skillRank: true,
        spikeTouch: true,
        blockTouch: true,
        status: true,
        player: { select: { avatarUrl: true, skillRank: true, countryCode: true, countryFlag: true, countryName: true, hometownCountry: true, height: true, joinedYear: true, bio: true, isCaptain: true, level: true } },
      },
      orderBy: [{ createdAt: 'asc' }],
    }),
    prisma.player.findMany({
      where: { isActive: true, ...(genderRestriction !== 'ALL' ? { gender: genderRestriction } : {}) },
      select: {
        id: true,
        fullName: true,
        jerseyNumber: true,
        position: true,
        level: true,
        squads: true,
        avatarUrl: true,
        bornYear: true,
        gender: true,
        skillRank: true,
        spikeTouch: true,
        blockTouch: true,
        user: { select: { email: true, phoneNumber: true } },
      },
      orderBy: [{ level: 'asc' }, { isCaptain: 'desc' }, { jerseyNumber: 'asc' }, { fullName: 'asc' }],
    }),
  ]);

  const attendees: PublicCheckInAttendee[] = [];
  const officialRoster: PublicCheckInAttendee[] = [];
  const reserveRoster: PublicCheckInAttendee[] = [];
  for (const row of checkIns) {
    const dto = toPublicAttendeeDto(row);
    attendees.push(dto);
    if (row.status === 'SELECTED') officialRoster.push(dto);
    else if (row.status === 'RESERVE') reserveRoster.push(dto);
  }
  const selectedCount = officialRoster.length;
  const counts = {} as Record<VolleyballPosition, { quota: number; registered: number }>;
  let totalQuota = 0;
  for (const pos of POSITION_QUOTA_ORDER) {
    const quota = Math.max(0, Number(positionQuotas?.[pos]) || 0);
    const registered = attendees.filter((a) => a.position === pos).length;
    counts[pos] = { quota, registered };
    totalQuota += quota;
  }

  const feeSplit = calculatePerPlayerFee({
    totalTeamFee: tournament.entryFeePerTeam,
    selectedCount,
    registeredCount: attendees.length,
    targetCount: totalQuota,
    fallbackPerPlayerFee: tournament.feePerPlayer,
  });

  const takenJerseyNumbers = attendees
    .map((a) => a.jerseyNumber)
    .filter((n): n is number => n !== null && n !== undefined)
    .sort((a, b) => a - b);

  const checkedInPlayerIds = new Set(
    checkIns.map((c) => c.playerId).filter((pid): pid is string => Boolean(pid))
  );

  const squadOptions: PublicCheckInSquadOption[] = players.map((p) => {
    const rawUserPhone = p.user?.phoneNumber || '';
    const rawUserEmail = (p.user?.email || '').trim().toLowerCase();
    const hasAccountPhone = Boolean(rawUserPhone && isValidVnPhone(normalizeCheckInPhone(rawUserPhone)));
    const hasAccountEmail = Boolean(rawUserEmail && VALID_EMAIL_RE.test(rawUserEmail));
    const resolvedSquads = resolvePlayerSquads(p);
    return {
      id: p.id,
      fullName: p.fullName,
      jerseyNumber: Number(p.jerseyNumber) || 0,
      position: p.position as VolleyballPosition,
      level: resolvedSquads[0],
      squads: resolvedSquads,
      avatarUrl: p.avatarUrl?.trim() || null,
      bornYear: p.bornYear ?? null,
      gender: p.gender === 'MALE' || p.gender === 'FEMALE' ? (p.gender as PlayerGender) : null,
      skillRank: (p.skillRank as SkillRank | null) ?? null,
      spikeTouch: p.spikeTouch !== null && p.spikeTouch !== undefined ? Number(p.spikeTouch) : null,
      blockTouch: p.blockTouch !== null && p.blockTouch !== undefined ? Number(p.blockTouch) : null,
      hasAccountPhone,
      hasAccountEmail,
      alreadyCheckedIn: checkedInPlayerIds.has(p.id),
    };
  });

  return {
    tournament: {
      id: tournament.id,
      slug: tournament.slug,
      name: tournament.name,
      subtitle: tournament.subtitle ?? undefined,
      mode: tournament.mode as TournamentMode,
      status: tournament.status as TournamentStatus,
      startDate: tournament.startDate,
      endDate: tournament.endDate ?? undefined,
      startTime: tournament.startTime ?? undefined,
      endTime: tournament.endTime ?? undefined,
      location: tournament.location,
      mapsUrl: tournament.mapsUrl ?? undefined,
      registrationDeadline: tournament.registrationDeadline ?? undefined,
      registrationDeadlineTime: tournament.registrationDeadlineTime ?? undefined,
      isRegistrationOpen: Boolean(tournament.isRegistrationOpen),
      isRosterLocked: Boolean(tournament.isRosterLocked),
      genderRestriction,
      positionQuotas,
      entryFeePerTeam: Math.max(0, Number(tournament.entryFeePerTeam) || 0),
      feePerPlayer: feeSplit.perPlayerFee,
      maxTeams: Math.max(2, Number(tournament.maxTeams) || 8),
      maxSquadSize: Math.max(6, Number(tournament.maxSquadSize) || 14),
      groupSetFormat: tournament.groupSetFormat || 'BO3',
      knockoutSetFormat: tournament.knockoutSetFormat || 'BO3',
      rulesPosterUrl: tournament.rulesPosterUrl ?? undefined,
      timelinePosterUrl: tournament.timelinePosterUrl ?? undefined,
    },
    checkInEnabled,
    isExpired,
    canSubmit,
    counts,
    totals: {
      registered: attendees.length,
      totalQuota,
    },
    feeSplit,
    takenJerseyNumbers,
    attendees,
    officialRoster,
    reserveRoster,
    squadOptions,
  };
}

/**
 * Public open-application submission (Squad or Guest):
 * - Always inserts with status = "PENDING" (no hard-lock / no auto-reserve)
 * - Enforces mandatory Email & VN Phone
 * - Enforces deduplication on: playerId, phone, email, AND jerseyNumber (if non-null)
 */
export async function submitPublicTournamentCheckIn(
  slugOrId: string,
  data: Record<string, any>
): Promise<TournamentCheckInSubmitResponse> {
  const tournament = await prisma.tournament.findFirst({
    where: {
      OR: [{ id: slugOrId }, { slug: slugOrId }],
      isActive: true,
      status: { not: 'CANCELLED' },
    },
  });

  if (!tournament) {
    throw new HttpError(404, 'Tournament not found or unavailable.');
  }

  const positionQuotas = normalizePositionQuotas(tournament.positionQuotas);
  if (tournament.mode !== 'PARTICIPATING' || !positionQuotas) {
    throw new HttpError(400, 'Squad check-in is not enabled for this tournament.');
  }

  if (tournament.status !== 'UPCOMING' || !tournament.isRegistrationOpen || tournament.isRosterLocked) {
    throw new HttpError(403, 'Registration is currently closed or the roster is locked.');
  }

  if (isCheckInDeadlinePassed(tournament.registrationDeadline, tournament.registrationDeadlineTime)) {
    throw new HttpError(403, 'The registration deadline for this tournament has passed.');
  }

  const rawPlayerId = typeof data.playerId === 'string' && data.playerId.trim() ? data.playerId.trim() : null;
  const note = typeof data.note === 'string' && data.note.trim() ? data.note.trim().slice(0, 200) : null;

  let playerId: string | null = null;
  let fullName: string;
  let birthYear: number;
  let gender: PlayerGender;
  let position: VolleyballPosition;
  let skillRank: SkillRank;
  let spikeTouch: number | null = null;
  let blockTouch: number | null = null;
  let jerseyNumber: number | null = null;
  let normalizedPhone: string;
  let normalizedEmail: string;

  if (rawPlayerId) {
    const squadPlayer = await prisma.player.findFirst({
      where: { id: rawPlayerId, isActive: true },
      include: { user: { select: { email: true, phoneNumber: true } } },
    });
    if (!squadPlayer) {
      throw new HttpError(404, 'Selected player was not found in the active DVA Squad.');
    }
    const genderRestriction = tournament.genderRestriction;
    if ((genderRestriction === 'FEMALE' || genderRestriction === 'MALE') && squadPlayer.gender !== genderRestriction) {
      throw new HttpError(400, genderRestriction === 'FEMALE' ? 'This tournament is open to Female players only.' : 'This tournament is open to Male players only.');
    }

    playerId = squadPlayer.id;
    fullName = squadPlayer.fullName;
    birthYear =
      squadPlayer.bornYear && squadPlayer.bornYear >= 1950
        ? squadPlayer.bornYear
        : typeof data.birthYear === 'number'
          ? data.birthYear
          : 2000;
    gender =
      squadPlayer.gender === 'MALE' || squadPlayer.gender === 'FEMALE'
        ? (squadPlayer.gender as PlayerGender)
        : data.gender === 'FEMALE'
          ? 'FEMALE'
          : 'MALE';
    position = (data.position || squadPlayer.position) as VolleyballPosition;
    skillRank = (squadPlayer.skillRank || data.skillRank || 'B') as SkillRank;
    spikeTouch =
      squadPlayer.spikeTouch !== null && squadPlayer.spikeTouch !== undefined
        ? Number(squadPlayer.spikeTouch)
        : null;
    blockTouch =
      squadPlayer.blockTouch !== null && squadPlayer.blockTouch !== undefined
        ? Number(squadPlayer.blockTouch)
        : null;
    // Allow Squad player to override jerseyNumber for this tournament if their default is already taken
    jerseyNumber =
      typeof data.jerseyNumber === 'number'
        ? data.jerseyNumber
        : squadPlayer.jerseyNumber !== null && squadPlayer.jerseyNumber !== undefined
          ? Number(squadPlayer.jerseyNumber)
          : null;

    const rawPhone =
      typeof data.phone === 'string' && data.phone.trim()
        ? data.phone.trim()
        : squadPlayer.user?.phoneNumber || '';
    normalizedPhone = normalizeCheckInPhone(rawPhone);
    if (!isValidVnPhone(normalizedPhone)) {
      throw new HttpError(400, 'Please enter a valid 10-digit Phone / Zalo number starting with 0.');
    }

    const rawEmail =
      typeof data.email === 'string' && data.email.trim()
        ? data.email.trim().toLowerCase()
        : (squadPlayer.user?.email || '').trim().toLowerCase();
    if (!rawEmail || !VALID_EMAIL_RE.test(rawEmail)) {
      throw new HttpError(400, 'Please enter a valid email address to receive roster updates.');
    }
    normalizedEmail = rawEmail;
  } else {
    if (!data.fullName || typeof data.fullName !== 'string' || data.fullName.trim().length < 2) {
      throw new HttpError(400, 'Please enter your full name (at least 2 characters).');
    }
    if (typeof data.birthYear !== 'number' || data.birthYear < 1950 || data.birthYear > 2016) {
      throw new HttpError(400, 'Please enter a valid birth year (1950–2016).');
    }
    if (data.gender !== 'MALE' && data.gender !== 'FEMALE') {
      throw new HttpError(400, 'Please select your gender.');
    }
    if (!data.position) {
      throw new HttpError(400, 'Please select your preferred playing position.');
    }
    if (!data.skillRank) {
      throw new HttpError(400, 'Please select your USAV skill level.');
    }
    normalizedPhone = normalizeCheckInPhone(String(data.phone || ''));
    if (!isValidVnPhone(normalizedPhone)) {
      throw new HttpError(400, 'Please enter a valid 10-digit Phone / Zalo number starting with 0.');
    }
    normalizedEmail = String(data.email || '').trim().toLowerCase();
    if (!normalizedEmail || !VALID_EMAIL_RE.test(normalizedEmail)) {
      throw new HttpError(400, 'Please enter a valid email address to receive roster updates.');
    }

    fullName = data.fullName.trim();
    birthYear = data.birthYear;
    gender = data.gender as PlayerGender;
    position = data.position as VolleyballPosition;
    skillRank = data.skillRank as SkillRank;
    spikeTouch = typeof data.spikeTouch === 'number' ? data.spikeTouch : null;
    blockTouch = typeof data.blockTouch === 'number' ? data.blockTouch : null;
    jerseyNumber = typeof data.jerseyNumber === 'number' ? data.jerseyNumber : null;
  }

  let created: {
    id: string;
    playerId: string | null;
    fullName: string;
    position: string;
    jerseyNumber: number | null;
    player?: { avatarUrl: string | null; skillRank: string | null } | null;
  };

  const runCreateTx = () =>
    prisma.$transaction(
      async (tx) => {
        if (playerId) {
          const dupPlayer = await tx.tournamentCheckIn.findUnique({
            where: { tournamentId_playerId: { tournamentId: tournament.id, playerId } },
            select: { id: true, position: true },
          });
          if (dupPlayer) {
            throw new HttpError(409, `You have already registered for this tournament (${dupPlayer.position}).`);
          }
        }

        const dupPhone = await tx.tournamentCheckIn.findUnique({
          where: { tournamentId_phone: { tournamentId: tournament.id, phone: normalizedPhone } },
          select: { id: true, fullName: true },
        });
        if (dupPhone) {
          throw new HttpError(
            409,
            `This Phone / Zalo number is already registered for this tournament (${dupPhone.fullName}).`
          );
        }

        const dupEmail = await tx.tournamentCheckIn.findFirst({
          where: { tournamentId: tournament.id, email: normalizedEmail },
          select: { id: true, fullName: true },
        });
        if (dupEmail) {
          throw new HttpError(
            409,
            `This email address is already registered for this tournament (${dupEmail.fullName}).`
          );
        }

        if (jerseyNumber !== null) {
          const dupJersey = await tx.tournamentCheckIn.findFirst({
            where: { tournamentId: tournament.id, jerseyNumber },
            select: { id: true, fullName: true },
          });
          if (dupJersey) {
            throw new HttpError(
              409,
              `Jersey #${jerseyNumber} is already taken (${dupJersey.fullName}). Please choose another number.`
            );
          }
        }

        return tx.tournamentCheckIn.create({
          data: {
            tournamentId: tournament.id,
            playerId,
            fullName,
            birthYear,
            gender,
            position,
            skillRank,
            spikeTouch,
            blockTouch,
            jerseyNumber,
            phone: normalizedPhone,
            email: normalizedEmail,
            status: 'PENDING',
            note,
          },
          select: {
            id: true,
            playerId: true,
            fullName: true,
            position: true,
            jerseyNumber: true,
            player: { select: { avatarUrl: true, skillRank: true, countryCode: true, countryFlag: true } },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

  try {
    created = await runCreateTx();
  } catch (err: any) {
    if (err instanceof HttpError) throw err;
    if (err?.code === 'P2034') {
      try {
        created = await runCreateTx();
      } catch (retryErr: any) {
        if (retryErr instanceof HttpError) throw retryErr;
        if (retryErr?.code === 'P2002') {
          throw new HttpError(409, 'This player or Phone / Zalo number is already registered for this tournament.');
        }
        throw retryErr;
      }
    } else if (err?.code === 'P2002') {
      throw new HttpError(409, 'This player or Phone / Zalo number is already registered for this tournament.');
    } else {
      throw err;
    }
  }

  // Non-blocking soft hint if Guest matches an active Squad player (same name + birthYear)
  let squadMatchHint: string | null = null;
  if (!playerId) {
    try {
      const matched = await prisma.player.findFirst({
        where: {
          isActive: true,
          fullName: { equals: fullName, mode: 'insensitive' },
          bornYear: birthYear,
        },
        select: { fullName: true, level: true },
      });
      if (matched) {
        squadMatchHint = `Your name and birth year match DVA Squad member ${matched.fullName} (${matched.level}). Next time you can select yourself quickly under the "From DVA Squad" tab.`;
      }
    } catch {
      // ignore non-critical hint lookup
    }
  }

  invalidateCache('tournaments');

  return {
    checkIn: toPublicAttendeeDto(created),
    status: 'PENDING',
    squadMatchHint,
  };
}

/**
 * SUPERADMIN only: full applicant list (with email, phone, USAV rank, jump metrics, notification state) + SELECTED position matrix.
 */
export async function listAdminTournamentCheckIns(
  tournamentId: string
): Promise<TournamentCheckInAdminResponse> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: {
      id: true,
      slug: true,
      name: true,
      positionQuotas: true,
      entryFeePerTeam: true,
      feePerPlayer: true,
      registrationDeadline: true,
      registrationDeadlineTime: true,
      isRegistrationOpen: true,
    },
  });

  if (!tournament) {
    throw new HttpError(404, 'Tournament not found.');
  }

  const rows = await prisma.tournamentCheckIn.findMany({
    where: { tournamentId },
    include: {
      player: {
        select: {
          avatarUrl: true,
          countryCode: true,
          isCaptain: true,
        },
      },
    },
    orderBy: [{ createdAt: 'asc' }],
  });

  const checkIns = rows.map(toAdminCheckInDto);
  const positionQuotas = normalizePositionQuotas(tournament.positionQuotas);
  const matrix = buildPositionMatrix(positionQuotas, checkIns);
  const feeSplit = calculatePerPlayerFee({
    totalTeamFee: tournament.entryFeePerTeam,
    selectedCount: matrix.totalSelected,
    registeredCount: matrix.totalRegistered,
    targetCount: matrix.totalQuota,
    fallbackPerPlayerFee: tournament.feePerPlayer,
  });
  const effectivePerPlayerFee = feeSplit.perPlayerFee;
  const paidCount = checkIns.filter((c) => c.isPaid).length;
  const pendingNotifyCount = checkIns.filter(
    (c) => c.status !== 'PENDING' && c.notifiedStatus !== c.status
  ).length;

  return {
    tournamentId: tournament.id,
    slug: tournament.slug,
    name: tournament.name,
    positionQuotas,
    entryFeePerTeam: Math.max(0, Number(tournament.entryFeePerTeam) || 0),
    feePerPlayer: effectivePerPlayerFee,
    feeSplit,
    registrationDeadline: tournament.registrationDeadline ?? undefined,
    registrationDeadlineTime: tournament.registrationDeadlineTime ?? undefined,
    isRegistrationOpen: Boolean(tournament.isRegistrationOpen),
    checkIns,
    counts: matrix.counts,
    summary: {
      totalSelected: matrix.totalSelected,
      totalReserve: matrix.totalReserve,
      totalPending: matrix.totalPending,
      totalRejected: matrix.totalRejected,
      totalRegistered: matrix.totalRegistered,
      totalQuota: matrix.totalQuota,
      paidCount,
      collectedAmount: paidCount * effectivePerPlayerFee,
      expectedAmount: matrix.totalSelected * effectivePerPlayerFee,
      pendingNotifyCount,
      isReadyToAccept: matrix.isReadyToAccept,
      missingPositions: matrix.missingPositions,
    },
  };
}

/**
 * SUPERADMIN only: update selection status (PENDING/SELECTED/RESERVE/REJECTED), paid flag, position, jerseyNumber, or note.
 * NEVER sends emails automatically — emails are dispatched ONLY when Superadmin explicitly triggers notify endpoints.
 */
export async function updateAdminTournamentCheckIn(
  checkInId: string,
  data: Record<string, any>,
  rawBody: Record<string, any>
): Promise<TournamentCheckIn> {
  const existing = await prisma.tournamentCheckIn.findUnique({ where: { id: checkInId } });
  if (!existing) {
    throw new HttpError(404, 'Check-in record not found.');
  }

  const updatePayload: Record<string, any> = {};
  if (
    data.status === 'PENDING' ||
    data.status === 'SELECTED' ||
    data.status === 'RESERVE' ||
    data.status === 'REJECTED'
  ) {
    updatePayload.status = data.status;
  }
  const has = (k: string) => Boolean(rawBody && Object.prototype.hasOwnProperty.call(rawBody, k));
  if (data.position) updatePayload.position = data.position;
  if (data.fullName) updatePayload.fullName = data.fullName;
  if (typeof data.birthYear === 'number') updatePayload.birthYear = data.birthYear;
  if (data.gender === 'MALE' || data.gender === 'FEMALE') updatePayload.gender = data.gender;
  if (data.skillRank) updatePayload.skillRank = data.skillRank;
  if (has('spikeTouch')) updatePayload.spikeTouch = rawBody.spikeTouch === null || rawBody.spikeTouch === '' ? null : data.spikeTouch;
  if (has('blockTouch')) updatePayload.blockTouch = rawBody.blockTouch === null || rawBody.blockTouch === '' ? null : data.blockTouch;
  if (has('phone')) {
    const normPhone = normalizeCheckInPhone(String(rawBody.phone || ''));
    if (!isValidVnPhone(normPhone)) throw new HttpError(400, 'Số Zalo / SĐT không hợp lệ (10 chữ số bắt đầu bằng 0).');
    if (normPhone !== existing.phone) {
      const dupPhone = await prisma.tournamentCheckIn.findFirst({ where: { tournamentId: existing.tournamentId, phone: normPhone, id: { not: existing.id } }, select: { fullName: true } });
      if (dupPhone) throw new HttpError(409, `Số Zalo / SĐT này đã có người đăng ký (${dupPhone.fullName}).`);
    }
    updatePayload.phone = normPhone;
  }
  if (has('email')) {
    const normEmail = String(rawBody.email || '').trim().toLowerCase();
    if (!normEmail || !VALID_EMAIL_RE.test(normEmail)) throw new HttpError(400, 'Địa chỉ Email không hợp lệ.');
    if (normEmail !== existing.email) {
      const dupEmail = await prisma.tournamentCheckIn.findFirst({ where: { tournamentId: existing.tournamentId, email: normEmail, id: { not: existing.id } }, select: { fullName: true } });
      if (dupEmail) throw new HttpError(409, `Email này đã có người đăng ký (${dupEmail.fullName}).`);
    }
    updatePayload.email = normEmail;
  }
  if (typeof data.isPaid === 'boolean') {
    updatePayload.isPaid = data.isPaid;
    updatePayload.paidAt = data.isPaid ? existing.paidAt ?? new Date() : null;
  }
  if (rawBody && Object.prototype.hasOwnProperty.call(rawBody, 'note')) {
    updatePayload.note =
      rawBody.note === null || String(rawBody.note).trim() === ''
        ? null
        : (data.note ?? String(rawBody.note).trim().slice(0, 200));
  }
  if (rawBody && Object.prototype.hasOwnProperty.call(rawBody, 'jerseyNumber')) {
    const nextJersey =
      rawBody.jerseyNumber === null || rawBody.jerseyNumber === '' ? null : data.jerseyNumber;
    if (nextJersey !== null && nextJersey !== existing.jerseyNumber) {
      const dup = await prisma.tournamentCheckIn.findFirst({
        where: {
          tournamentId: existing.tournamentId,
          jerseyNumber: nextJersey,
          id: { not: existing.id },
        },
        select: { fullName: true },
      });
      if (dup) {
        throw new HttpError(
          409,
          `Số áo #${nextJersey} đã có người đăng ký (${dup.fullName}). Vui lòng chọn số áo khác.`
        );
      }
    }
    updatePayload.jerseyNumber = nextJersey;
  }

  const updated = await prisma.tournamentCheckIn.update({
    where: { id: checkInId },
    data: updatePayload,
  });

  invalidateCache('tournaments');
  return toAdminCheckInDto(updated);
}

/**
 * SUPERADMIN only: delete an application record.
 */
export async function deleteAdminTournamentCheckIn(checkInId: string): Promise<{ success: boolean }> {
  const existing = await prisma.tournamentCheckIn.findUnique({
    where: { id: checkInId },
    select: { id: true },
  });
  if (!existing) {
    throw new HttpError(404, 'Check-in record not found.');
  }

  await prisma.tournamentCheckIn.delete({ where: { id: checkInId } });
  invalidateCache('tournaments');
  return { success: true };
}

export interface TournamentCheckInNotifyOpts {
  gatheringNote?: string; forceResend?: boolean; templateType?: TournamentMailTemplate;
  practiceDate?: string; practiceTime?: string; callTime?: string; tournamentHours?: string; teamName?: string; overrideToEmail?: string | null;
}
const resolveAlertTeamName = (t: { genderRestriction?: string | null; teams?: Array<{ name: string; isDvaTeam?: boolean }> }, explicit?: string) =>
  explicit?.trim() || t.teams?.find((x) => x.isDvaTeam || /^dva\b/i.test(x.name))?.name || (t.genderRestriction === 'FEMALE' ? "DVA WOMEN'S" : t.genderRestriction === 'MALE' ? "DVA MEN'S" : 'DVA VOLLEYBALL CLUB');

/** SUPERADMIN only: manually send selection result or PRACTICE/MATCH_DAY alert email for 1 applicant via Resend. */
export async function notifySingleTournamentCheckIn(checkInId: string, opts: TournamentCheckInNotifyOpts = {}): Promise<TournamentCheckInNotifyResult> {
  const record = await prisma.tournamentCheckIn.findUnique({ where: { id: checkInId }, include: { tournament: { include: { teams: { select: { name: true, isDvaTeam: true } } } } } });
  if (!record) throw new HttpError(404, 'Không tìm thấy đơn đăng ký.');
  const templateType: TournamentMailTemplate = opts.templateType || 'RESULT';
  const decision = normalizeStatus(record.status);
  if (templateType === 'RESULT' && decision === 'PENDING') throw new HttpError(400, 'VĐV này đang ở trạng thái Chờ duyệt (PENDING). Hãy chọn Được chọn / Dự bị / Không phù hợp trước khi gửi mail.');

  const [selectedCount, registeredCount] = await Promise.all([
    prisma.tournamentCheckIn.count({
      where: { tournamentId: record.tournamentId, status: 'SELECTED' },
    }),
    prisma.tournamentCheckIn.count({
      where: { tournamentId: record.tournamentId },
    }),
  ]);
  const quotas = normalizePositionQuotas(record.tournament.positionQuotas);
  const targetCount = quotas
    ? POSITION_QUOTA_ORDER.reduce((sum, pos) => sum + (Number(quotas[pos]) || 0), 0)
    : 0;
  const feeSplit = calculatePerPlayerFee({
    totalTeamFee: record.tournament.entryFeePerTeam,
    selectedCount,
    registeredCount,
    targetCount,
    fallbackPerPlayerFee: record.tournament.feePerPlayer,
  });

  const mailResult = await sendTournamentSelectionResultEmail({
    toEmail: (opts.overrideToEmail || '').trim().toLowerCase() || record.email, fullName: record.fullName, phone: record.phone,
    position: record.position, jerseyNumber: record.jerseyNumber, decision: decision === 'PENDING' ? 'SELECTED' : decision,
    tournamentName: record.tournament.name, tournamentSlug: record.tournament.slug, scheduleText: formatTournamentScheduleDisplay(record.tournament as any),
    location: record.tournament.location, mapsUrl: record.tournament.mapsUrl, feePerPlayer: feeSplit.perPlayerFee,
    ...opts, templateType, teamName: resolveAlertTeamName(record.tournament, opts.teamName),
  });
  if (!mailResult.sent) return { checkIn: toAdminCheckInDto(record), sent: false, error: mailResult.error || 'Không thể gửi email qua Resend.' };
  const updated = templateType === 'RESULT' && !opts.overrideToEmail?.trim()
    ? await prisma.tournamentCheckIn.update({ where: { id: record.id }, data: { notifiedAt: new Date(), notifiedStatus: decision } })
    : record;

  return {
    checkIn: toAdminCheckInDto(updated),
    sent: true,
    messageId: mailResult.messageId,
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * SUPERADMIN only: manually batch-send result emails for all decided applicants whose current status hasn't been emailed yet.
 * Uses 550ms sequential pacing to respect Resend rate limits and persists notifiedAt/notifiedStatus per successful email.
 */
export async function notifyBatchTournamentCheckIns(
  tournamentId: string,
  opts: TournamentCheckInNotifyOpts = {}
): Promise<TournamentCheckInBatchNotifyResult> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { teams: { select: { name: true, isDvaTeam: true } } },
  });
  if (!tournament) {
    throw new HttpError(404, 'Tournament not found.');
  }

  const templateType: TournamentMailTemplate = opts.templateType || 'RESULT';
  const [allRows, totalRegistered] = await Promise.all([
    prisma.tournamentCheckIn.findMany({
      where: { tournamentId, status: { in: ['SELECTED', 'RESERVE', 'REJECTED'] } },
      orderBy: [{ createdAt: 'asc' }],
    }),
    prisma.tournamentCheckIn.count({ where: { tournamentId } }),
  ]);

  const targets =
    templateType === 'PRACTICE' || templateType === 'MATCH_DAY'
      ? allRows.filter((row) => row.status === 'SELECTED')
      : opts.forceResend
        ? allRows
        : allRows.filter((row) => row.notifiedStatus !== row.status);

  if (targets.length === 0) {
    return { totalTargeted: 0, sentCount: 0, failedCount: 0, failures: [] };
  }

  const selectedCount = allRows.filter((r) => r.status === 'SELECTED').length;
  const quotas = normalizePositionQuotas(tournament.positionQuotas);
  const targetCount = quotas
    ? POSITION_QUOTA_ORDER.reduce((sum, pos) => sum + (Number(quotas[pos]) || 0), 0)
    : 0;
  const feeSplit = calculatePerPlayerFee({
    totalTeamFee: tournament.entryFeePerTeam,
    selectedCount,
    registeredCount: totalRegistered,
    targetCount,
    fallbackPerPlayerFee: tournament.feePerPlayer,
  });

  const scheduleText = formatTournamentScheduleDisplay(tournament as any);
  let sentCount = 0;
  let failedCount = 0;
  const failures: Array<{ checkInId: string; fullName: string; email: string; error: string }> = [];

  for (let i = 0; i < targets.length; i++) {
    const row = targets[i];
    const decision = normalizeStatus(row.status) as 'SELECTED' | 'RESERVE' | 'REJECTED';

    const mailResult = await sendTournamentSelectionResultEmail({
      toEmail: row.email,
      fullName: row.fullName,
      phone: row.phone,
      position: row.position,
      jerseyNumber: row.jerseyNumber,
      decision,
      tournamentName: tournament.name,
      tournamentSlug: tournament.slug,
      scheduleText,
      location: tournament.location,
      mapsUrl: tournament.mapsUrl,
      feePerPlayer: feeSplit.perPlayerFee, ...opts, templateType, teamName: resolveAlertTeamName(tournament, opts.teamName),
    });
    if (mailResult.sent) {
      sentCount += 1;
      if (templateType === 'RESULT') await prisma.tournamentCheckIn.update({ where: { id: row.id }, data: { notifiedAt: new Date(), notifiedStatus: decision } });
    } else {
      failedCount += 1;
      failures.push({
        checkInId: row.id,
        fullName: row.fullName,
        email: row.email,
        error: mailResult.error || 'Unknown email error',
      });
    }

    // Pace requests to stay well within Resend 2 req/s rate limit
    if (i < targets.length - 1) {
      await sleep(550);
    }
  }

  return {
    totalTargeted: targets.length,
    sentCount,
    failedCount,
    failures,
  };
}
