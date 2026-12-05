import { prisma } from '../../config/prisma';
import { HttpError } from '../../utils/validation';
import {
  buildPracticeMemberKey,
  buildPracticeNameKey,
  estimatePracticeCourtCost,
  normalizePracticePhone,
} from '../../../src/shared/practiceKey';

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Payload = Record<string, unknown>;
type WalletTxType = 'TOPUP' | 'CHARGE' | 'REFUND' | 'ADJUST';

const SESSION_INCLUDE = { attendees: { orderBy: { createdAt: 'asc' as const } } };
const OFFICIAL_STATUSES = ['REGISTERED', 'ATTENDED'];
const COMPLETED_LOCK_ERR = 'Buổi tập đã chốt hoàn thành (COMPLETED). Chỉ SUPERADMIN mới có quyền chỉnh sửa dữ liệu lịch sử.';
const COMPLETED_ROLE_ERR = 'Chỉ Superadmin mới có quyền chốt hoàn thành buổi tập.';

export const DEFAULT_PRACTICE_TEMPLATES = [
  {
    title: 'Đệm bóng bước 1 & Di chuyển phòng thủ cơ bản',
    focusArea: 'PASSING',
    durationMinutes: 90,
    content: [
      '00-15p: Khởi động khớp vai, cổ tay, cổ chân + chạy bước ngang / bước chéo quanh lưới.',
      '15-35p: Tư thế đệm bóng chuẩn (hạ trọng tâm, khóa khuỷu tay, điều hướng bằng vai) — đánh đôi cự ly 4m -> 7m.',
      '35-60p: Di chuyển bắt bước 1 từ phát bóng dễ (vị trí 5-6-1) đưa bóng chuẩn về vùng chuyền hai (khu vực 2-3).',
      '60-80p: Phản xạ phòng thủ bóng nhẹ/bỏ nhỏ + bọc lót hàng sau theo nhóm 3 người.',
      '80-90p: Mini-game 6v6 bắt buộc chạm bước 1 chuẩn + giãn cơ thả lỏng.',
    ].join('\n'),
    equipmentList: '12 bóng Mikasa V200W, 12 cọc tiêu đánh dấu vị trí, 2 rổ bóng, còi HLV',
    sortOrder: 0,
  },
  {
    title: 'Chuyền hai cơ bản & Kỹ thuật phát bóng ổn định',
    focusArea: 'SETTING',
    durationMinutes: 90,
    content: [
      '00-15p: Khởi động ngón tay, cổ tay với bóng (chạm ngắn trên đầu, đẩy tường liên tục).',
      '15-40p: Kỹ thuật tạo hình tam giác tay + nhún chân đẩy bóng bổng biên 4 và biên 2.',
      '40-65p: Phối hợp Bước 1 -> Chuyền hai sửa bóng lệch lưới (chạy 3 bước vào điểm rơi).',
      '65-80p: Kỹ thuật phát bóng cao tay cơ bản / phát bóng bay (Float Serve) nhắm ô mục tiêu 1-5-6.',
      '80-90p: Thử thách chuỗi 10 quả phát bóng qua lưới liên tiếp + thả lỏng.',
    ].join('\n'),
    equipmentList: '12 bóng Mikasa V200W, 4 vòng mục tiêu / thảm đích phát bóng, 1 rổ bóng',
    sortOrder: 1,
  },
  {
    title: 'Đập bóng lấy đà 3 bước & Phòng thủ chuyển trạng thái',
    focusArea: 'SPIKING',
    durationMinutes: 90,
    content: [
      '00-15p: Khởi động vai dây kháng lực + bật nhảy nhẹ làm nóng khớp gối.',
      '15-35p: Tập nhịp bước đà 3 bước (Trái - Phải - Trái cho tay phải), vung tay lấy đà và điểm tiếp xúc bóng cao.',
      '35-60p: HLV tung bóng biên 4 & biên 2 -> học viên vào đà đánh kiểm soát vào sân (ưu tiên tư thế & gập cổ tay).',
      '60-80p: Tình huống liên hoàn: Đỡ phát bóng -> Lùi lấy đà -> Tấn công & che chắn bọc lót.',
      '80-90p: Đấu tập có điều kiện (chấm điểm kỹ thuật đà nhảy) + giãn cơ cuối buổi.',
    ].join('\n'),
    equipmentList: '12 bóng Mikasa V200W, 6 dây kháng lực khởi động vai, cọc tiêu đánh dấu vạch 3m',
    sortOrder: 2,
  },
] as const;

let templateSeedInflight: Promise<void> | null = null;
export async function ensurePracticeTemplatesSeeded(): Promise<void> {
  if (templateSeedInflight) return templateSeedInflight;
  templateSeedInflight = (async () => {
    if ((await prisma.practiceDrillTemplate.count()) === 0) {
      await prisma.practiceDrillTemplate.createMany({ data: [...DEFAULT_PRACTICE_TEMPLATES] });
    }
  })().finally(() => { templateSeedInflight = null; });
  return templateSeedInflight;
}

// ============================================================================
// SHARED GUARDS, NORMALIZERS & WALLET TX HELPERS
// ============================================================================

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;
const cleanStr = (v: unknown) => String(v ?? '').trim();
const cleanNull = (v: unknown) => (v ? cleanStr(v) || null : null);
const cleanNat = (v: unknown) => (v ? cleanStr(v).toUpperCase().slice(0, 10) || null : null);
const isOfficial = (st: string) => st === 'REGISTERED' || st === 'ATTENDED';
const isPaid = (st: string) => st === 'PAID_TRANSFER' || st === 'PAID_CASH' || st === 'PAID_WALLET';

function assertSuperAdmin(ok: boolean, msg = COMPLETED_ROLE_ERR) {
  if (!ok) throw new HttpError(403, msg);
}
function assertEditable(status: string, isSA: boolean) {
  if (status === 'COMPLETED') assertSuperAdmin(isSA, COMPLETED_LOCK_ERR);
}
async function mustFind<T>(promise: Promise<T | null>, msg: string): Promise<T> {
  const row = await promise;
  if (!row) throw new HttpError(404, msg);
  return row;
}
function addDaysIso(dateStr: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const dt = m
    ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days))
    : new Date(Date.now() + days * 86400000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

interface SessionLike {
  courtCost: number;
  feePerPerson: number;
  attendees?: Array<{ attendanceStatus: string; paymentStatus: string; walletChargedAmount: number }>;
  [k: string]: unknown;
}

function enrichSession<T extends SessionLike>(session: T | null, isSA: boolean) {
  if (!session) return null;
  const fee = Number(session.feePerPerson) || 0;
  let activeCount = 0, waitlistCount = 0, attendedCount = 0, paidCount = 0, collectedAmount = 0;
  for (const a of session.attendees ?? []) {
    if (isOfficial(a.attendanceStatus)) activeCount += 1;
    if (a.attendanceStatus === 'WAITLIST') waitlistCount += 1;
    if (a.attendanceStatus === 'ATTENDED') attendedCount += 1;
    if (isPaid(a.paymentStatus)) {
      paidCount += 1;
      collectedAmount += a.paymentStatus === 'PAID_WALLET' && a.walletChargedAmount > 0 ? a.walletChargedAmount : fee;
    }
  }
  const { courtCost, ...rest } = session;
  return {
    ...rest,
    ...(isSA ? { courtCost } : {}),
    activeCount, waitlistCount, attendedCount, paidCount, collectedAmount,
    expectedAmount: activeCount * fee,
  };
}

async function assertCapacity(tx: TxClient, sessionId: string, maxPlayers: number, action: string) {
  const count = await tx.practiceAttendee.count({ where: { sessionId, attendanceStatus: { in: OFFICIAL_STATUSES } } });
  const cap = Math.max(1, Number(maxPlayers) || 14);
  if (count >= cap) {
    throw new HttpError(400, `Lớp đã đủ sĩ số tối đa (${cap}), cần báo nghỉ 1 suất chính thức trước khi ${action}.`);
  }
}

/** Single-query wallet resolution with deterministic priority: id > memberKey > nameKey > fullName. */
async function resolveWallet(tx: TxClient, opts: { walletId?: string | null; fullName: string; phone?: string | null }) {
  const primaryKey = buildPracticeMemberKey(opts.fullName, opts.phone);
  const nameKey = buildPracticeNameKey(opts.fullName);
  const keys = nameKey !== primaryKey ? [primaryKey, nameKey] : [primaryKey];
  const rows = await tx.practiceMemberWallet.findMany({
    where: {
      OR: [
        ...(opts.walletId ? [{ id: opts.walletId }] : []),
        { memberKey: { in: keys } },
        { fullName: { equals: opts.fullName.trim(), mode: 'insensitive' } },
      ],
    },
    orderBy: { balance: 'desc' },
  });
  if (!rows.length) return null;
  return (
    (opts.walletId ? rows.find((w) => w.id === opts.walletId) : undefined) ??
    rows.find((w) => w.memberKey === primaryKey) ??
    rows.find((w) => w.memberKey === nameKey) ??
    rows[0]
  );
}

async function logWalletTx(
  tx: TxClient,
  e: { walletId: string; sessionId?: string | null; type: WalletTxType; amount: number; balanceAfter: number; note?: string | null; createdBy?: string | null }
) {
  await tx.practiceWalletTransaction.create({
    data: {
      walletId: e.walletId,
      sessionId: e.sessionId ?? null,
      type: e.type,
      amount: e.amount,
      balanceAfter: e.balanceAfter,
      note: e.note ? String(e.note).slice(0, 300) : null,
      createdBy: e.createdBy ?? null,
    },
  });
}

async function chargeWalletTx(
  tx: TxClient,
  wallet: { id: string; fullName: string; balance: number },
  amount: number,
  meta?: { sessionId?: string | null; note?: string | null; createdBy?: string | null }
) {
  if (amount <= 0) return wallet;
  const res = await tx.practiceMemberWallet.updateMany({
    where: { id: wallet.id, balance: { gte: amount } },
    data: { balance: { decrement: amount } },
  });
  if (res.count === 0) {
    const fresh = await tx.practiceMemberWallet.findUnique({ where: { id: wallet.id }, select: { balance: true } });
    const cur = fresh?.balance ?? wallet.balance ?? 0;
    throw new HttpError(
      400,
      `Số dư ví của ${wallet.fullName} không đủ (hiện còn ${fmtVnd(cur)}, cần ${fmtVnd(amount)} — thiếu ${fmtVnd(Math.max(0, amount - cur))}). Vui lòng báo Superadmin nạp thêm.`
    );
  }
  const updated = await tx.practiceMemberWallet.findUniqueOrThrow({ where: { id: wallet.id } });
  await logWalletTx(tx, { walletId: wallet.id, sessionId: meta?.sessionId, type: 'CHARGE', amount: -amount, balanceAfter: updated.balance, note: meta?.note || 'Trừ ví buổi tập Practice', createdBy: meta?.createdBy });
  return updated;
}

async function resolveAndChargeTx(
  tx: TxClient,
  p: { walletId?: string | null; fullName: string; phone?: string | null; session: { id: string; title: string; date: string; feePerPerson: number }; actor?: string }
) {
  const wallet = await resolveWallet(tx, p);
  if (!wallet) throw new HttpError(400, `Học viên "${p.fullName}" chưa có ví tháng. Vui lòng báo Superadmin tạo ví và nạp tiền trước.`);
  const chargeAmount = Math.max(0, Number(p.session.feePerPerson) || 0);
  const updatedWallet = await chargeWalletTx(tx, wallet, chargeAmount, {
    sessionId: p.session.id,
    note: `Trừ ví buổi ${p.session.title} (${p.session.date})`,
    createdBy: p.actor,
  });
  return { walletId: wallet.id, walletChargedAmount: chargeAmount, updatedWallet };
}

async function refundWalletTx(
  tx: TxClient,
  walletId: string | null | undefined,
  amount: number,
  meta?: { sessionId?: string | null; note?: string | null; createdBy?: string | null }
) {
  if (!walletId || amount <= 0) return null;
  if (!(await tx.practiceMemberWallet.findUnique({ where: { id: walletId }, select: { id: true } }))) return null;
  const updated = await tx.practiceMemberWallet.update({ where: { id: walletId }, data: { balance: { increment: amount } } });
  await logWalletTx(tx, { walletId, sessionId: meta?.sessionId, type: 'REFUND', amount, balanceAfter: updated.balance, note: meta?.note || 'Hoàn ví buổi tập Practice', createdBy: meta?.createdBy });
  return updated;
}

// ============================================================================
// PRACTICE SESSIONS & SETTINGS
// ============================================================================

export async function getDefaultPracticeFee(): Promise<number> {
  const cfg = await prisma.appConfig.findUnique({ where: { id: 'default' }, select: { defaultPracticeFee: true } });
  return typeof cfg?.defaultPracticeFee === 'number' ? cfg.defaultPracticeFee : 70000;
}

export async function updateDefaultPracticeFee(defaultPracticeFee: number) {
  const saved = await prisma.appConfig.upsert({
    where: { id: 'default' },
    update: { defaultPracticeFee },
    create: { id: 'default', googleScriptUrl: '', defaultPracticeFee },
    select: { defaultPracticeFee: true },
  });
  return { defaultPracticeFee: saved.defaultPracticeFee };
}

export async function listPracticeSessions(isSA: boolean) {
  const [rows, defaultPracticeFee] = await Promise.all([
    prisma.practiceSession.findMany({ include: SESSION_INCLUDE, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] }),
    getDefaultPracticeFee(),
  ]);
  return { sessions: rows.map((r) => enrichSession(r, isSA)), defaultPracticeFee };
}

export async function createPracticeSession(data: Payload, opts: { isSuperAdmin: boolean; createdBy?: string }) {
  const status = String(data.status || 'OPEN');
  if (status === 'COMPLETED') assertSuperAdmin(opts.isSuperAdmin);

  let lessonPlanContent = cleanNull(data.lessonPlanContent);
  let equipmentList = cleanNull(data.equipmentList);
  const templateId = cleanNull(data.templateId);
  const [tpl, defaultFee] = await Promise.all([
    templateId && (!lessonPlanContent || !equipmentList)
      ? prisma.practiceDrillTemplate.findUnique({ where: { id: templateId }, select: { content: true, equipmentList: true } })
      : Promise.resolve(null),
    getDefaultPracticeFee(),
  ]);
  if (tpl) { lessonPlanContent ||= tpl.content; equipmentList ||= tpl.equipmentList ?? null; }

  const timeSlot = cleanStr(data.timeSlot || '17:30 - 19:00');
  const minPlayers = data.minPlayers !== undefined ? Number(data.minPlayers) : 10;
  const maxPlayers = opts.isSuperAdmin && data.maxPlayers !== undefined ? Number(data.maxPlayers) : Math.max(14, minPlayers);
  if (maxPlayers < minPlayers) throw new HttpError(400, 'Sĩ số tối đa (maxPlayers) phải lớn hơn hoặc bằng sĩ số tối thiểu (minPlayers).');

  const created = await prisma.practiceSession.create({
    data: {
      title: cleanStr(data.title), date: cleanStr(data.date), timeSlot, courtName: cleanStr(data.courtName), coachName: cleanStr(data.coachName),
      feePerPerson: opts.isSuperAdmin && data.feePerPerson !== undefined ? Number(data.feePerPerson) : defaultFee,
      minPlayers, maxPlayers,
      courtCost: opts.isSuperAdmin && data.courtCost !== undefined ? Number(data.courtCost) : estimatePracticeCourtCost(timeSlot),
      status, templateId, lessonPlanContent, equipmentList, notes: cleanNull(data.notes), createdBy: opts.createdBy || null,
    },
    include: SESSION_INCLUDE,
  });
  return enrichSession(created, opts.isSuperAdmin);
}

export async function updatePracticeSession(id: string, data: Payload, isSA: boolean) {
  const existing = await mustFind(
    prisma.practiceSession.findUnique({ where: { id }, select: { id: true, status: true, minPlayers: true, maxPlayers: true } }),
    'Không tìm thấy buổi tập.'
  );
  assertEditable(existing.status, isSA);
  if (data.status === 'COMPLETED') assertSuperAdmin(isSA);

  const nextMin = data.minPlayers !== undefined ? Number(data.minPlayers) : existing.minPlayers;
  const nextMax = isSA && data.maxPlayers !== undefined ? Number(data.maxPlayers) : existing.maxPlayers;
  if (nextMax < nextMin) throw new HttpError(400, `Sĩ số tối đa (${nextMax}) phải lớn hơn hoặc bằng sĩ số tối thiểu (${nextMin}).`);

  const patch: Record<string, unknown> = {};
  for (const k of ['title', 'date', 'timeSlot', 'courtName', 'coachName'] as const) if (data[k] !== undefined) patch[k] = cleanStr(data[k]);
  for (const k of ['templateId', 'lessonPlanContent', 'equipmentList', 'notes'] as const) if (data[k] !== undefined) patch[k] = cleanNull(data[k]);
  if (isSA && data.feePerPerson !== undefined) patch.feePerPerson = Number(data.feePerPerson);
  if (isSA && data.courtCost !== undefined) patch.courtCost = Number(data.courtCost);
  if (data.minPlayers !== undefined) patch.minPlayers = nextMin;
  if (isSA && data.maxPlayers !== undefined) patch.maxPlayers = nextMax;
  if (data.status !== undefined) patch.status = String(data.status);

  const updated = await prisma.practiceSession.update({ where: { id }, data: patch, include: SESSION_INCLUDE });
  return enrichSession(updated, isSA);
}

export async function duplicatePracticeSession(
  sourceId: string,
  data: { autoFillWalletMembers?: boolean },
  opts: { isSuperAdmin: boolean; createdBy?: string }
) {
  const [source, feePerPerson] = await Promise.all([
    mustFind(prisma.practiceSession.findUnique({ where: { id: sourceId } }), 'Không tìm thấy buổi tập gốc để nhân bản.'),
    getDefaultPracticeFee(),
  ]);
  const nextDate = addDaysIso(source.date, 7);

  return prisma.$transaction(async (tx) => {
    const newSession = await tx.practiceSession.create({
      data: {
        title: source.title, date: nextDate, timeSlot: source.timeSlot, courtName: source.courtName, coachName: source.coachName,
        feePerPerson, minPlayers: source.minPlayers, maxPlayers: source.maxPlayers,
        courtCost: estimatePracticeCourtCost(source.timeSlot), status: 'OPEN',
        templateId: source.templateId, lessonPlanContent: source.lessonPlanContent, equipmentList: source.equipmentList,
        notes: source.notes, createdBy: opts.createdBy || null,
      },
    });

    const updatedWallets = [];
    let autoFilledCount = 0;

    if (data.autoFillWalletMembers) {
      const eligible = await tx.practiceMemberWallet.findMany({
        where: { balance: { gte: feePerPerson } },
        orderBy: { fullName: 'asc' },
        take: Math.max(1, source.maxPlayers || 14),
      });
      if (eligible.length > 0) {
        // Single batch lookup for latest desiredPosition across all eligible wallets (eliminates N+1)
        const recent = await tx.practiceAttendee.findMany({
          where: { OR: [{ walletId: { in: eligible.map((w) => w.id) } }, { fullName: { in: eligible.map((w) => w.fullName), mode: 'insensitive' } }] },
          orderBy: { createdAt: 'desc' },
          select: { walletId: true, fullName: true, desiredPosition: true },
        });
        const posById = new Map<string, string>(), posByName = new Map<string, string>();
        for (const r of recent) {
          if (r.walletId && !posById.has(r.walletId)) posById.set(r.walletId, r.desiredPosition);
          const nk = r.fullName.trim().toLowerCase();
          if (!posByName.has(nk)) posByName.set(nk, r.desiredPosition);
        }

        const rows = [];
        for (const w of eligible) {
          updatedWallets.push(await chargeWalletTx(tx, w, feePerPerson, { sessionId: newSession.id, note: `Tự điền ví buổi ${newSession.title} (${nextDate})`, createdBy: opts.createdBy }));
          rows.push({
            sessionId: newSession.id, fullName: w.fullName, phone: w.phone,
            desiredPosition: posById.get(w.id) ?? posByName.get(w.fullName.trim().toLowerCase()) ?? 'ALL_ROUND',
            paymentStatus: 'PAID_WALLET', attendanceStatus: 'REGISTERED', walletId: w.id, walletChargedAmount: feePerPerson,
          });
        }
        await tx.practiceAttendee.createMany({ data: rows });
        autoFilledCount = rows.length;
      }
    }

    const full = await tx.practiceSession.findUnique({ where: { id: newSession.id }, include: SESSION_INCLUDE });
    return { session: enrichSession(full, opts.isSuperAdmin), autoFilledCount, wallets: updatedWallets };
  });
}

export async function deletePracticeSession(id: string, actor?: string) {
  const existing = await mustFind(
    prisma.practiceSession.findUnique({
      where: { id },
      select: {
        id: true, title: true, date: true, status: true,
        attendees: { where: { paymentStatus: 'PAID_WALLET', walletChargedAmount: { gt: 0 }, walletId: { not: null } }, select: { walletId: true, walletChargedAmount: true } },
      },
    }),
    'Không tìm thấy buổi tập.'
  );

  await prisma.$transaction(async (tx) => {
    if (existing.status !== 'COMPLETED') {
      for (const att of existing.attendees) {
        await refundWalletTx(tx, att.walletId, att.walletChargedAmount, { sessionId: existing.id, note: `Hoàn ví do xóa buổi ${existing.title} (${existing.date})`, createdBy: actor });
      }
    }
    await tx.practiceSession.delete({ where: { id } });
  });
  return { success: true, id };
}

// ============================================================================
// PRACTICE ATTENDEES
// ============================================================================

export async function addPracticeAttendee(sessionId: string, data: Payload, isSA: boolean, actor?: string) {
  const session = await mustFind(
    prisma.practiceSession.findUnique({ where: { id: sessionId }, select: { id: true, title: true, date: true, status: true, maxPlayers: true, feePerPerson: true } }),
    'Không tìm thấy buổi tập.'
  );
  assertEditable(session.status, isSA);

  const fullName = cleanStr(data.fullName);
  const phone = cleanNull(data.phone);
  const nationality = isSA ? cleanNat(data.nationality) : null;

  return prisma.$transaction(async (tx) => {
    const officialCount = await tx.practiceAttendee.count({ where: { sessionId, attendanceStatus: { in: OFFICIAL_STATUSES } } });
    const requested = String(data.attendanceStatus || 'REGISTERED');
    const autoWaitlisted = isOfficial(requested) && officialCount >= Math.max(1, session.maxPlayers || 14);
    const attendanceStatus = autoWaitlisted ? 'WAITLIST' : requested;
    const paymentStatus = attendanceStatus === 'WAITLIST' ? 'UNPAID' : String(data.paymentStatus || 'UNPAID');
    if (paymentStatus === 'PAID_WALLET' && attendanceStatus === 'CANCELLED') {
      throw new HttpError(400, 'Không thể trừ ví tháng cho học viên đã báo nghỉ (CANCELLED).');
    }

    const charged = paymentStatus === 'PAID_WALLET'
      ? await resolveAndChargeTx(tx, { walletId: cleanNull(data.walletId), fullName, phone, session, actor })
      : null;

    const attendee = await tx.practiceAttendee.create({
      data: {
        sessionId, fullName, phone, nationality,
        desiredPosition: String(data.desiredPosition || 'ALL_ROUND'), note: cleanNull(data.note),
        paymentStatus, attendanceStatus,
        walletId: charged?.walletId ?? null, walletChargedAmount: charged?.walletChargedAmount ?? 0,
      },
    });
    return { attendee, wallet: charged?.updatedWallet ?? null, autoWaitlisted };
  });
}

export async function markAllAttendeesAttended(sessionId: string, isSA: boolean) {
  const session = await mustFind(prisma.practiceSession.findUnique({ where: { id: sessionId }, select: { id: true, status: true } }), 'Không tìm thấy buổi tập.');
  assertEditable(session.status, isSA);
  const res = await prisma.practiceAttendee.updateMany({ where: { sessionId, attendanceStatus: 'REGISTERED' }, data: { attendanceStatus: 'ATTENDED' } });
  const refreshed = await prisma.practiceSession.findUnique({ where: { id: sessionId }, include: SESSION_INCLUDE });
  return { updatedCount: res.count, session: enrichSession(refreshed, isSA) };
}

export async function promotePracticeAttendee(attendeeId: string, isSA: boolean) {
  const existing = await mustFind(
    prisma.practiceAttendee.findUnique({ where: { id: attendeeId }, select: { id: true, sessionId: true, attendanceStatus: true, session: { select: { status: true, maxPlayers: true } } } }),
    'Không tìm thấy học viên.'
  );
  assertEditable(existing.session.status, isSA);
  if (existing.attendanceStatus !== 'WAITLIST') throw new HttpError(400, 'Học viên này không ở danh sách dự bị (WAITLIST).');

  return prisma.$transaction(async (tx) => {
    await assertCapacity(tx, existing.sessionId, existing.session.maxPlayers, 'đôn dự bị');
    const attendee = await tx.practiceAttendee.update({ where: { id: attendeeId }, data: { attendanceStatus: 'REGISTERED' } });
    return { attendee, wallet: null };
  });
}

export async function updatePracticeAttendee(attendeeId: string, data: Payload, isSA: boolean, actor?: string) {
  const existing = await mustFind(
    prisma.practiceAttendee.findUnique({
      where: { id: attendeeId },
      include: { session: { select: { id: true, title: true, date: true, status: true, maxPlayers: true, feePerPerson: true } } },
    }),
    'Không tìm thấy học viên trong buổi tập.'
  );
  assertEditable(existing.session.status, isSA);

  const nextFullName = data.fullName !== undefined ? cleanStr(data.fullName) : existing.fullName;
  const nextPhone = data.phone !== undefined ? cleanNull(data.phone) : existing.phone;
  const nextAttendance = data.attendanceStatus !== undefined ? String(data.attendanceStatus) : existing.attendanceStatus;
  let nextPayment = data.paymentStatus !== undefined ? String(data.paymentStatus) : existing.paymentStatus;

  if ((nextAttendance === 'CANCELLED' || nextAttendance === 'WAITLIST') && existing.paymentStatus === 'PAID_WALLET') nextPayment = 'UNPAID';
  if ((nextAttendance === 'CANCELLED' || nextAttendance === 'WAITLIST') && nextPayment === 'PAID_WALLET') {
    throw new HttpError(400, nextAttendance === 'WAITLIST' ? 'Không thể trừ ví tháng cho học viên đang ở danh sách dự bị (WAITLIST).' : 'Không thể trừ ví tháng cho học viên đã báo nghỉ (CANCELLED).');
  }

  const wasOfficial = isOfficial(existing.attendanceStatus), willBeOfficial = isOfficial(nextAttendance);
  const wasWallet = existing.paymentStatus === 'PAID_WALLET', willBeWallet = nextPayment === 'PAID_WALLET';

  return prisma.$transaction(async (tx) => {
    if (!wasOfficial && willBeOfficial) await assertCapacity(tx, existing.sessionId, existing.session.maxPlayers, 'chuyển lên danh sách chính');

    let walletId = existing.walletId, walletChargedAmount = existing.walletChargedAmount, updatedWallet = null;
    if (wasWallet && !willBeWallet) {
      const refundAmt = existing.walletChargedAmount > 0 ? existing.walletChargedAmount : Math.max(0, existing.session.feePerPerson || 0);
      updatedWallet = await refundWalletTx(tx, existing.walletId, refundAmt, {
        sessionId: existing.sessionId,
        note: `${nextAttendance === 'CANCELLED' ? 'Hoàn ví báo nghỉ' : 'Hoàn ví đổi hình thức đóng phí'} buổi ${existing.session.title} (${existing.session.date})`,
        createdBy: actor,
      });
      walletId = null; walletChargedAmount = 0;
    } else if (!wasWallet && willBeWallet) {
      const charged = await resolveAndChargeTx(tx, { walletId: cleanNull(data.walletId) ?? existing.walletId, fullName: nextFullName, phone: nextPhone, session: existing.session, actor });
      walletId = charged.walletId; walletChargedAmount = charged.walletChargedAmount; updatedWallet = charged.updatedWallet;
    }

    const attendee = await tx.practiceAttendee.update({
      where: { id: attendeeId },
      data: {
        fullName: nextFullName, phone: nextPhone,
        nationality: isSA && data.nationality !== undefined ? cleanNat(data.nationality) : existing.nationality,
        desiredPosition: data.desiredPosition !== undefined ? String(data.desiredPosition) : existing.desiredPosition,
        note: data.note !== undefined ? cleanNull(data.note) : existing.note,
        attendanceStatus: nextAttendance, paymentStatus: nextPayment, walletId, walletChargedAmount,
      },
    });
    const suggestedWaitlist = wasOfficial && nextAttendance === 'CANCELLED'
      ? await tx.practiceAttendee.findFirst({ where: { sessionId: existing.sessionId, attendanceStatus: 'WAITLIST' }, orderBy: { createdAt: 'asc' }, select: { id: true, fullName: true } })
      : null;
    return { attendee, wallet: updatedWallet, suggestedWaitlist };
  });
}

export async function deletePracticeAttendee(attendeeId: string, actor?: string) {
  const existing = await mustFind(
    prisma.practiceAttendee.findUnique({
      where: { id: attendeeId },
      select: { id: true, sessionId: true, paymentStatus: true, walletId: true, walletChargedAmount: true, session: { select: { status: true, title: true, date: true } } },
    }),
    'Không tìm thấy học viên trong buổi tập.'
  );
  return prisma.$transaction(async (tx) => {
    const wallet = existing.session.status !== 'COMPLETED' && existing.paymentStatus === 'PAID_WALLET' && existing.walletId && existing.walletChargedAmount > 0
      ? await refundWalletTx(tx, existing.walletId, existing.walletChargedAmount, { sessionId: existing.sessionId, note: `Hoàn ví do xóa khỏi buổi ${existing.session.title} (${existing.session.date})`, createdBy: actor })
      : null;
    await tx.practiceAttendee.delete({ where: { id: attendeeId } });
    return { success: true, id: attendeeId, sessionId: existing.sessionId, wallet };
  });
}

// ============================================================================
// DRILL TEMPLATES & MEMBER WALLETS
// ============================================================================

export async function listPracticeTemplates() {
  await ensurePracticeTemplatesSeeded();
  return prisma.practiceDrillTemplate.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });
}

export async function createPracticeTemplate(data: Payload) {
  await ensurePracticeTemplatesSeeded();
  const maxOrder = await prisma.practiceDrillTemplate.aggregate({ _max: { sortOrder: true } });
  return prisma.practiceDrillTemplate.create({
    data: {
      title: cleanStr(data.title), focusArea: String(data.focusArea || 'GENERAL'),
      durationMinutes: data.durationMinutes !== undefined ? Number(data.durationMinutes) : 90,
      content: cleanStr(data.content), equipmentList: cleanNull(data.equipmentList),
      sortOrder: data.sortOrder !== undefined ? Number(data.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
}

export async function updatePracticeTemplate(id: string, data: Payload) {
  await mustFind(prisma.practiceDrillTemplate.findUnique({ where: { id }, select: { id: true } }), 'Không tìm thấy giáo án mẫu.');
  const patch: Record<string, unknown> = {};
  if (data.title !== undefined) patch.title = cleanStr(data.title);
  if (data.focusArea !== undefined) patch.focusArea = String(data.focusArea);
  if (data.durationMinutes !== undefined) patch.durationMinutes = Number(data.durationMinutes);
  if (data.content !== undefined) patch.content = cleanStr(data.content);
  if (data.equipmentList !== undefined) patch.equipmentList = cleanNull(data.equipmentList);
  if (data.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder);
  return prisma.practiceDrillTemplate.update({ where: { id }, data: patch });
}

export async function deletePracticeTemplate(id: string) {
  await mustFind(prisma.practiceDrillTemplate.findUnique({ where: { id }, select: { id: true } }), 'Không tìm thấy giáo án mẫu.');
  await prisma.practiceDrillTemplate.delete({ where: { id } });
  return { success: true, id };
}

export const listPracticeWallets = () => prisma.practiceMemberWallet.findMany({ orderBy: [{ balance: 'desc' }, { fullName: 'asc' }] });

export async function listWalletTransactions(walletId: string) {
  const [wallet, transactions] = await Promise.all([
    mustFind(prisma.practiceMemberWallet.findUnique({ where: { id: walletId } }), 'Không tìm thấy ví học viên.'),
    prisma.practiceWalletTransaction.findMany({ where: { walletId }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  return { wallet, transactions };
}

export async function createPracticeWallet(data: Payload, actor?: string) {
  const fullName = cleanStr(data.fullName);
  const phone = data.phone ? normalizePracticePhone(String(data.phone)) || null : null;
  const memberKey = buildPracticeMemberKey(fullName, phone);
  const initialDeposit = data.initialDeposit !== undefined ? Math.max(0, Number(data.initialDeposit)) : 0;

  const dup = await prisma.practiceMemberWallet.findUnique({ where: { memberKey }, select: { fullName: true, balance: true } });
  if (dup) throw new HttpError(409, `Ví tháng của "${dup.fullName}" đã tồn tại (số dư ${fmtVnd(dup.balance)}). Hãy dùng nút Nạp tiền thay vì tạo mới.`);

  return prisma.$transaction(async (tx) => {
    const created = await tx.practiceMemberWallet.create({
      data: { memberKey, fullName, phone, balance: initialDeposit, totalDeposited: initialDeposit, notes: cleanNull(data.notes) },
    });
    if (initialDeposit > 0) {
      await logWalletTx(tx, { walletId: created.id, type: 'TOPUP', amount: initialDeposit, balanceAfter: initialDeposit, note: cleanNull(data.notes) || 'Nạp tiền mở ví tháng', createdBy: actor });
    }
    return created;
  });
}

export async function topupPracticeWallet(id: string, data: Payload, actor?: string) {
  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount === 0) throw new HttpError(400, 'Số tiền nạp/điều chỉnh phải khác 0.');

  return prisma.$transaction(async (tx) => {
    const existing = await mustFind(tx.practiceMemberWallet.findUnique({ where: { id } }), 'Không tìm thấy ví học viên.');
    const nextBalance = existing.balance + amount;
    if (nextBalance < 0) throw new HttpError(400, `Không thể giảm số dư xuống âm (số dư hiện tại: ${fmtVnd(existing.balance)}).`);

    const updated = await tx.practiceMemberWallet.update({
      where: { id },
      data: { balance: nextBalance, totalDeposited: amount > 0 ? existing.totalDeposited + amount : existing.totalDeposited, ...(data.notes !== undefined ? { notes: cleanNull(data.notes) } : {}) },
    });
    await logWalletTx(tx, { walletId: id, type: amount > 0 ? 'TOPUP' : 'ADJUST', amount, balanceAfter: nextBalance, note: cleanNull(data.notes) || (amount > 0 ? 'Nạp tiền ví tháng' : 'Điều chỉnh giảm số dư ví'), createdBy: actor });
    return updated;
  });
}

export async function updatePracticeWallet(id: string, data: Payload) {
  const existing = await mustFind(prisma.practiceMemberWallet.findUnique({ where: { id } }), 'Không tìm thấy ví học viên.');
  const nextFullName = data.fullName !== undefined ? cleanStr(data.fullName) : existing.fullName;
  const nextPhone = data.phone !== undefined ? (data.phone ? normalizePracticePhone(String(data.phone)) || null : null) : existing.phone;
  const nextMemberKey = buildPracticeMemberKey(nextFullName, nextPhone);

  if (nextMemberKey !== existing.memberKey) {
    const conflict = await prisma.practiceMemberWallet.findUnique({ where: { memberKey: nextMemberKey }, select: { id: true, fullName: true } });
    if (conflict && conflict.id !== id) throw new HttpError(409, `Thông tin SĐT/tên bị trùng với ví của "${conflict.fullName}".`);
  }
  return prisma.practiceMemberWallet.update({
    where: { id },
    data: { fullName: nextFullName, phone: nextPhone, memberKey: nextMemberKey, ...(data.notes !== undefined ? { notes: cleanNull(data.notes) } : {}) },
  });
}

export async function deletePracticeWallet(id: string) {
  const existing = await mustFind(prisma.practiceMemberWallet.findUnique({ where: { id }, select: { id: true, fullName: true, balance: true } }), 'Không tìm thấy ví học viên.');
  if (existing.balance > 0) throw new HttpError(400, `Ví của "${existing.fullName}" vẫn còn số dư ${fmtVnd(existing.balance)}. Vui lòng điều chỉnh số dư về 0 trước khi xóa.`);
  await prisma.practiceMemberWallet.delete({ where: { id } });
  return { success: true, id };
}
