import crypto from 'crypto';
import { env, readJsonFileSafe } from '../../config/env';
import {
  dbCircuitBreaker,
  prisma,
  toBookingDto,
  toClosedSlotDto,
  toCourseDto,
  toCourtDto,
  toGuestSessionDto,
  toRegistrationDto,
} from '../../config/prisma';
import { createHoldReleaseManager, extractConciseErrorMessage } from '../../utils/bookingHolds';
import { getOrSetCache, invalidateCache } from '../../utils/cache';
import { HttpError } from '../../utils/validation';
import {
  ADDON_PRICES,
  getDefaultWeeklyScheduleForCourt,
  getScheduleSlotsForCourtAndDate,
  normalizeCourtWeeklySchedule,
  parseSlotLabel,
  rangesOverlap,
  toMinutes,
} from '../../../src/shared/schedule';
import {
  COURT_DEFAULT_ADDRESS,
  COURT_DEFAULT_MAPS_URL,
  COURT_GATE_IMAGE,
  generateGuestSessionTransferDescription,
  getAdminEmail,
  getResendApiKey,
  getResendClient,
  getSenderEmail,
  GuestSessionEmailPayload,
  sendAdminNotification,
  sendBookingConfirmationEmail,
  sendGuestSessionEmail,
  sendAdminRefundRequestEmail,
  sendTrainingCourtGuideEmail,
  sendTrainingFullSlotRejectionEmail,
  sendTrainingRegistrationEmail,
} from '../../utils/email.service';
import { buildBookingApprovedEmail } from '../../../src/shared/bookingConfirmEmail';
import {
  buildShopOrderSheetPayload,
  dispatchGoogleSheetsWebhookAsync,
} from '../integrations/sheets.service';
import { toOrderDto } from '../../config/prisma';
import {
  buildDangKyKhoaHocSheetRow,
  buildRefundVietQrUrl,
  formatRosterForSheet,
  formatTrainingTransferContent,
  getPackageSpecificFields,
  resolveTrainingPackageCode,
  resolveTrainingPackageType,
  sanitizePackageDetails,
  TrainingPackageDetails,
} from '../../../src/shared/trainingPackages';
import {
  getGuestCreditBalance,
  GuestSessionApplyCreditResult,
  GuestSessionPaymentStatus,
  isSameGuestIdentity,
} from '../../../src/types';

const todayVN = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const nowMinutesVN = () => {
  const [h, m] = new Date()
    .toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23' })
    .split(':')
    .map(Number);
  return h * 60 + m;
};

const holdReleaseManager = createHoldReleaseManager({
  cooldownMs: 15_000,
  runCleanup: async (now) => {
    const result = await prisma.booking.updateMany({
      where: {
        paymentStatus: 'PENDING',
        holdExpiresAt: { lte: now },
      },
      data: {
        paymentStatus: 'CANCELLED',
        holdExpiresAt: null,
      },
    });
    dbCircuitBreaker.markSuccess();
    if (result.count > 0) {
      invalidateCache('bookings');
    }
    return result.count;
  },
  onError: (err, delayMs) => {
    dbCircuitBreaker.trip(err);
    const secs = Math.round(delayMs / 1000);
    console.warn(
      `[Bookings] Skipped expired-hold cleanup (backing off ${secs}s): ${extractConciseErrorMessage(err)}`
    );
  },
});

export async function releaseExpiredHolds(): Promise<void> {
  if (!dbCircuitBreaker.canAttempt().allowed) return;
  await holdReleaseManager.releaseExpiredHolds();
}

// ============================================================================
// Courts & Closed Slots
// ============================================================================
export async function listCourts(staff: boolean) {
  const loader = async () => {
    try {
      const dbCourts = await prisma.court.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
      });
      return dbCourts.map(toCourtDto);
    } catch (error) {
      console.error('[API ERROR] GET /api/courts:', error);
      const fileCourts = readJsonFileSafe<any[]>('courts.json', []);
      return fileCourts.filter((c: any) => c.isActive !== false).map(toCourtDto);
    }
  };
  if (!staff) {
    return getOrSetCache('courts:public', 120_000, loader);
  }
  return loader();
}

export async function createCourt(data: Record<string, any>) {
  const courtId = `court-${crypto.randomUUID().slice(0, 8)}`;
  const rawCode = (data.code || data.shortName || data.name)
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  let uniqueCode = rawCode || `COURT_${Date.now().toString().slice(-4)}`;
  for (let i = 0; i < 8; i++) {
    const exists = await prisma.court.findUnique({ where: { code: uniqueCode }, select: { id: true } });
    if (!exists) break;
    uniqueCode = `${rawCode || 'COURT'}_${crypto.randomInt(100, 999)}`;
  }

  const rawSubCourts = Array.isArray(data.subCourts) ? data.subCourts : undefined;
  const defaultSchedule = getDefaultWeeklyScheduleForCourt(courtId);
  const resolvedSchedule = data.weeklySchedule
    ? normalizeCourtWeeklySchedule(data.weeklySchedule, courtId, rawSubCourts)
    : rawSubCourts && rawSubCourts.length > 1
      ? normalizeCourtWeeklySchedule(defaultSchedule, courtId, rawSubCourts)
      : defaultSchedule;

  const isMaint = Boolean(data.status === 'MAINTENANCE' || data.isMaintenance === true || data.isAvailable === false);
  const created = await prisma.court.create({
    data: {
      id: courtId,
      code: uniqueCode,
      shortName: data.shortName || uniqueCode.replace(/_/g, ' ').slice(0, 16),
      name: data.name,
      address: data.address || 'DVA Sports Center, Hà Nội',
      description:
        data.description ||
        'Sân bóng chuyền tiêu chuẩn thi đấu FIVB trang bị thảm Taraflex Pro chống chấn thương và hệ thống chiếu sáng tiêu chuẩn.',
      floorType: data.floorType || 'Gerflor Taraflex Sport Pro',
      hourlyRate: data.hourlyRate !== undefined ? Math.round(Number(data.hourlyRate)) : 500000,
      minHours: data.minHours !== undefined ? Number(data.minHours) : 1.5,
      includes:
        Array.isArray(data.includes) && data.includes.length > 0
          ? data.includes
          : [
              '1 Free Official Mikasa V200W Match Ball',
              'Manual/Electronic scoreboard & referee whistle',
              'Airflow cooling & locker rooms',
            ],
      imageUrl: data.imageUrl || '/courts/btl.webp',
      status: isMaint ? 'MAINTENANCE' : 'ACTIVE',
      isMaintenance: isMaint,
      isAvailable: !isMaint,
      isActive: true,
      subCourts: rawSubCourts || [],
      weeklySchedule: resolvedSchedule as any,
    },
  });
  invalidateCache(['courts', 'home']);
  return toCourtDto(created);
}

export async function updateCourt(id: string, data: Record<string, any>) {
  const existing = await prisma.court.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Court not found');
  const { weeklySchedule, status, isMaintenance, isAvailable, ...rest } = data;

  let nextMaintenance: boolean | undefined;
  if (status !== undefined) nextMaintenance = status === 'MAINTENANCE';
  else if (isMaintenance !== undefined) nextMaintenance = Boolean(isMaintenance);
  else if (isAvailable !== undefined) nextMaintenance = !isAvailable;

  const updated = await prisma.court.update({
    where: { id },
    data: {
      ...rest,
      ...(rest.hourlyRate !== undefined ? { hourlyRate: Math.round(Number(rest.hourlyRate)) } : {}),
      ...(nextMaintenance !== undefined
        ? { status: nextMaintenance ? 'MAINTENANCE' : 'ACTIVE', isMaintenance: nextMaintenance, isAvailable: !nextMaintenance }
        : {}),
      ...(weeklySchedule !== undefined
        ? { weeklySchedule: normalizeCourtWeeklySchedule(weeklySchedule, id, rest.subCourts ?? existing.subCourts) as any }
        : {}),
    },
  });
  invalidateCache(['courts', 'home']);
  return toCourtDto(updated);
}

export async function toggleCourtMaintenance(
  id: string,
  input: { status?: 'ACTIVE' | 'MAINTENANCE'; isMaintenance?: boolean }
) {
  const existing = await prisma.court.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Court not found');

  const currentlyMaintenance = Boolean(
    existing.isMaintenance === true || existing.status === 'MAINTENANCE' || existing.isAvailable === false
  );

  let nextMaintenance: boolean;
  if (input.status === 'MAINTENANCE' || input.status === 'ACTIVE') {
    nextMaintenance = input.status === 'MAINTENANCE';
  } else if (typeof input.isMaintenance === 'boolean') {
    nextMaintenance = input.isMaintenance;
  } else {
    nextMaintenance = !currentlyMaintenance;
  }

  const updated = await prisma.court.update({
    where: { id },
    data: {
      status: nextMaintenance ? 'MAINTENANCE' : 'ACTIVE',
      isMaintenance: nextMaintenance,
      isAvailable: !nextMaintenance,
    },
  });

  invalidateCache(['courts', 'home']);
  return {
    success: true,
    status: nextMaintenance ? 'MAINTENANCE' : 'ACTIVE',
    isMaintenance: nextMaintenance,
    court: toCourtDto(updated),
  };
}

export async function deleteCourt(id: string) {
  const existing = await prisma.court.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'Court not found');

  const bookingCount = await prisma.booking.count({ where: { courtId: id } });
  if (bookingCount > 0) {
    const softDeleted = await prisma.court.update({
      where: { id },
      data: { isActive: false, isAvailable: false },
    });
    invalidateCache(['courts', 'home']);
    return {
      success: true,
      softDeleted: true,
      message: 'Court has linked bookings and has been archived (isActive = false).',
      court: toCourtDto(softDeleted),
    };
  }

  await prisma.court.delete({ where: { id } });
  invalidateCache(['courts', 'home']);
  return { success: true, softDeleted: false, message: 'Court permanently deleted.' };
}

export async function listClosedSlots(
  filters: { courtId?: string; date?: string; subCourt?: string },
  staff: boolean
) {
  const loader = async () => {
    const dbSlots = await prisma.closedSlot.findMany({
      where: {
        ...(filters.courtId ? { courtId: filters.courtId } : {}),
        ...(filters.date ? { date: filters.date } : {}),
        ...(filters.subCourt ? { subCourt: filters.subCourt } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return dbSlots.map(toClosedSlotDto);
  };
  if (!staff) {
    const key = `closed-slots:public:${filters.courtId || 'all'}:${filters.date || 'all'}:${filters.subCourt || 'all'}`;
    return getOrSetCache(key, 30_000, loader);
  }
  return loader();
}

export async function toggleClosedSlot(
  input: { courtId: string; date: string; slotLabel: string; reason?: string; subCourt?: string },
  closedBy: string
) {
  const targetCourt = await prisma.court.findUnique({ where: { id: input.courtId }, select: { id: true, name: true } });
  if (!targetCourt) throw new HttpError(400, 'Unknown court');
  if (!parseSlotLabel(input.slotLabel)) {
    throw new HttpError(400, 'slotLabel must contain a "HH:mm - HH:mm" range');
  }

  const resolvedSubCourt = input.subCourt || '';
  const existing = await prisma.closedSlot.findUnique({
    where: {
      courtId_date_slotLabel_subCourt: {
        courtId: input.courtId,
        date: input.date,
        slotLabel: input.slotLabel,
        subCourt: resolvedSubCourt,
      },
    },
  });

  if (existing) {
    await prisma.closedSlot.delete({ where: { id: existing.id } });
    invalidateCache('closed-slots');
    return { success: true, action: 'REOPENED' as const, slot: toClosedSlotDto(existing) };
  }

  const created = await prisma.closedSlot.create({
    data: {
      id: `cs-${crypto.randomUUID()}`,
      courtId: input.courtId,
      courtName: targetCourt.name,
      subCourt: resolvedSubCourt,
      date: input.date,
      slotLabel: input.slotLabel,
      reason:
        input.reason ||
        (resolvedSubCourt ? `Reserved / Maintenance (${resolvedSubCourt}) by Admin` : 'Reserved / Maintenance by Admin'),
      closedBy,
    },
  });
  invalidateCache('closed-slots');
  return { success: true, action: 'CLOSED' as const, slot: toClosedSlotDto(created) };
}

// ============================================================================
// Bookings
// ============================================================================
async function hasBookingConflict(
  courtId: string,
  date: string,
  start: string,
  end: string,
  subCourt?: string | null,
  ignoreId?: string,
  tx?: any
): Promise<boolean> {
  const now = new Date();
  const dbClient = tx?.booking ? tx : prisma;
  const activeBookings = await dbClient.booking.findMany({
    where: {
      courtId,
      bookingDate: date,
      ...(ignoreId ? { id: { not: ignoreId } } : {}),
      OR: [
        { paymentStatus: 'PAID' },
        {
          paymentStatus: 'PENDING',
          OR: [{ holdExpiresAt: { gt: now } }, { holdExpiresAt: null }],
        },
      ],
    },
    select: { startTime: true, endTime: true, paymentStatus: true, holdExpiresAt: true, subCourt: true },
  });
  return activeBookings.some((b: any) => {
    if (subCourt && b.subCourt && b.subCourt !== subCourt) return false;
    const status = String(b.paymentStatus).toUpperCase();
    const isBookedOrHolding =
      status === 'PAID' ||
      status === 'CONFIRMED' ||
      ((status === 'HOLDING' || status === 'PENDING') && (!b.holdExpiresAt || b.holdExpiresAt > now));
    return isBookedOrHolding && rangesOverlap(start, end, b.startTime, b.endTime);
  });
}

async function hasClosedSlotConflict(
  courtId: string,
  date: string,
  start: string,
  end: string,
  subCourt?: string | null,
  tx?: any
): Promise<boolean> {
  const dbClient = tx?.closedSlot ? tx : prisma;
  const slots = await dbClient.closedSlot.findMany({
    where: { courtId, date },
    select: { slotLabel: true, subCourt: true },
  });
  return slots.some((cs: any) => {
    if (subCourt && cs.subCourt && cs.subCourt !== subCourt) return false;
    const range = parseSlotLabel(cs.slotLabel);
    return !!range && rangesOverlap(start, end, range.start, range.end);
  });
}

export async function listBookings(filters: { date?: string; courtId?: string }, isSuperAdminUser: boolean) {
  await releaseExpiredHolds();

  if (!isSuperAdminUser) {
    const cacheKey = `bookings:public-avail:${filters.date || 'all'}:${filters.courtId || 'all'}`;
    return getOrSetCache(cacheKey, 10_000, async () => {
      const dbBookings = await prisma.booking.findMany({
        where: {
          ...(filters.date ? { bookingDate: filters.date } : {}),
          ...(filters.courtId ? { courtId: filters.courtId } : {}),
          paymentStatus: { not: 'CANCELLED' },
        },
        select: {
          id: true,
          courtId: true,
          subCourt: true,
          bookingDate: true,
          startTime: true,
          endTime: true,
          paymentStatus: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return dbBookings;
    });
  }

  const dbBookings = await prisma.booking.findMany({
    where: {
      ...(filters.date ? { bookingDate: filters.date } : {}),
      ...(filters.courtId ? { courtId: filters.courtId } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });
  return dbBookings.map(toBookingDto);
}

export async function createBooking(
  data: Record<string, any>,
  rawAddons: unknown,
  staff: boolean
) {
  await releaseExpiredHolds();
  const { courtId, bookingDate, startTime, endTime } = data;

  const targetCourt = await prisma.court.findUnique({ where: { id: courtId } });
  if (!targetCourt) throw new HttpError(400, 'Unknown court.');
  if (targetCourt.status === 'MAINTENANCE' || targetCourt.isMaintenance === true || targetCourt.isAvailable === false) {
    throw new HttpError(400, 'Sân hiện đang trong thời gian bảo trì, vui lòng chọn sân khác hoặc quay lại sau.');
  }
  if (targetCourt.isActive === false && !staff) {
    throw new HttpError(409, 'This court is currently unavailable for booking.');
  }
  if (toMinutes(endTime) <= toMinutes(startTime)) {
    throw new HttpError(400, 'End time must be after start time.');
  }

  const courtHasSubCourts =
    (Array.isArray(targetCourt.subCourts) && targetCourt.subCourts.length > 0) ||
    courtId === 'court-btl' ||
    targetCourt.code === 'BTL_TT';
  const resolvedSubCourt = data.subCourt || (courtHasSubCourts ? 'Sân A' : undefined);

  if (!staff) {
    const today = todayVN();
    if (bookingDate < today || (bookingDate === today && toMinutes(endTime) <= nowMinutesVN())) {
      throw new HttpError(400, 'This time slot is in the past. Please choose a future slot.');
    }
  }

  const scheduleSlots = getScheduleSlotsForCourtAndDate(
    courtId,
    bookingDate,
    targetCourt.weeklySchedule as any,
    resolvedSubCourt
  );
  const scheduleSlot = scheduleSlots.find((s) => s.start === startTime && s.end === endTime);
  if (!scheduleSlot && !staff) {
    throw new HttpError(400, 'The selected time is not an available session for this court and date.');
  }

  const hourlyRate = Number(targetCourt.hourlyRate);
  const totalHours = scheduleSlot?.durationHours ?? (toMinutes(endTime) - toMinutes(startTime)) / 60;
  const addons = data.addons || { mineralWaterBottles: 0, mikasaBallCrate: false, certifiedReferee: false };
  const addonsPrice =
    Number(addons.mineralWaterBottles || 0) * ADDON_PRICES.mineralWaterBottle +
    (addons.mikasaBallCrate ? ADDON_PRICES.mikasaBallCrate : 0) +
    (addons.certifiedReferee ? ADDON_PRICES.certifiedReferee : 0);
  const courtPrice = Math.round(hourlyRate * totalHours);
  const totalPrice = courtPrice + addonsPrice;

  const slotLabel = `${startTime} - ${endTime}`;
  const courtShort =
    targetCourt.shortName ||
    (courtId === 'court-btl' ? 'BTL TT' : courtId === 'court-thecong' ? 'THE CONG' : 'MY DINH');
  const slotClean = `${startTime.replace(':', 'H')} ${endTime.replace(':', 'H')}`.toUpperCase();
  const dateNum = bookingDate.replace(/-/g, '');

  const subTag = resolvedSubCourt ? (resolvedSubCourt.toUpperCase().includes('B') ? 'B' : 'A') : '';
  const courtTag = courtId === 'court-btl' ? (subTag ? `BTL-${subTag}` : 'BTL') : courtId === 'court-thecong' ? 'TC' : 'MD';
  const subMemo = resolvedSubCourt ? ` ${resolvedSubCourt.replace(/\s+/g, ' ').toUpperCase()}` : '';

  const holdExpiresAt = new Date(Date.now() + env.bookingHoldMinutes * 60 * 1000);

  const createdBooking = await prisma.$transaction(async (tx) => {
    try {
      const lockKey = `booking:${courtId}:${bookingDate}:${resolvedSubCourt || ''}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    } catch (lockErr) {
      console.warn('[Booking Advisory Lock Notice]:', lockErr);
    }

    if (await hasBookingConflict(courtId, bookingDate, startTime, endTime, resolvedSubCourt, undefined, tx)) {
      throw new HttpError(409, 'Khung giờ này vừa có người đặt trước, vui lòng chọn khung giờ khác.');
    }
    if (await hasClosedSlotConflict(courtId, bookingDate, startTime, endTime, resolvedSubCourt, tx)) {
      throw new HttpError(
        409,
        `Ca sân ${resolvedSubCourt ? `(${resolvedSubCourt}) ` : ''}này hiện đang đóng hoặc bảo trì!`
      );
    }

    let bookingCode = '';
    for (let i = 0; i < 8; i++) {
      bookingCode = `DVA-${courtTag}-${dateNum}-${crypto.randomInt(1000, 10000)}`;
      const exists = await tx.booking.findUnique({ where: { bookingCode }, select: { id: true } });
      if (!exists) break;
    }

    const transferContent = `${bookingCode} ${courtShort}${subMemo} ${slotClean}`.toUpperCase();

    return tx.booking.create({
      data: {
        id: `b-${crypto.randomUUID()}`,
        bookingCode,
        courtId,
        courtName: targetCourt.name,
        subCourt: resolvedSubCourt ?? null,
        customerName: data.customerName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone,
        bookingDate,
        startTime,
        endTime,
        totalHours,
        courtPrice,
        addons: addons as any,
        addonsPrice,
        totalPrice,
        paymentStatus: 'PENDING',
        transferContent,
        notes: data.notes ?? null,
        holdExpiresAt,
      },
    });
  });

  invalidateCache('bookings');
  const dto = toBookingDto(createdBooking);

  const addonsList: string[] = Array.isArray(rawAddons)
    ? rawAddons.map(String).filter(Boolean)
    : [
        ...(addons.mineralWaterBottles > 0 ? [`Nước khoáng (${addons.mineralWaterBottles} chai)`] : []),
        ...(addons.mikasaBallCrate ? ['Thùng bóng Mikasa'] : []),
        ...(addons.certifiedReferee ? ['Trọng tài chuẩn FIVB'] : []),
      ];

  const courtDisplayName = resolvedSubCourt ? `${targetCourt.name} - ${resolvedSubCourt}` : targetCourt.name;
  dispatchGoogleSheetsWebhookAsync('Court_Bookings', 'DatSan', {
    'Mã đặt sân': dto.bookingCode || dto.id,
    'Tên sân': courtDisplayName,
    'Ngày đặt': bookingDate,
    'Khung giờ': slotLabel,
    'Tổng số giờ': totalHours || 1.5,
    'Họ tên khách': dto.customerName,
    'Số điện thoại': dto.customerPhone,
    Email: dto.customerEmail || '',
    'Tổng tiền (VNĐ)': dto.totalPrice,
    'Trạng thái': dto.paymentStatus || 'PENDING',
    'Ghi chú': dto.notes || (addonsList.length ? addonsList.join(', ') : 'Không có'),
  });

  sendAdminNotification({
    type: 'BOOK_COURT',
    title: `Đặt Sân: ${targetCourt.name} (${resolvedSubCourt || dto.subCourt || 'Sân A'})`,
    code: dto.bookingCode || dto.id,
    customerName: dto.customerName,
    phone: dto.customerPhone,
    email: dto.customerEmail || undefined,
    amount: dto.totalPrice,
    transferContent: dto.transferContent,
    details: [
      { label: 'Sân đặt', value: courtDisplayName },
      { label: 'Ngày chơi', value: bookingDate },
      { label: 'Khung giờ', value: slotLabel },
      { label: 'Trạng thái', value: dto.paymentStatus || 'PENDING' },
      { label: 'Ghi chú', value: dto.notes || (addonsList.length ? addonsList.join(', ') : 'Không có') },
    ],
  }).catch((err) => console.error('[Admin Alert Error - Court Booking]:', err?.message || err));

  return dto;
}

export async function updateBookingStatus(id: string, paymentStatus: 'PENDING' | 'PAID' | 'CANCELLED') {
  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) throw new HttpError(404, 'Booking not found');

  if (
    booking.paymentStatus === 'CANCELLED' &&
    paymentStatus !== 'CANCELLED' &&
    (await hasBookingConflict(booking.courtId, booking.bookingDate, booking.startTime, booking.endTime, booking.subCourt, booking.id))
  ) {
    throw new HttpError(409, 'This slot has been booked by someone else in the meantime.');
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { paymentStatus, holdExpiresAt: null },
    include: { court: true },
  });
  invalidateCache('bookings');

  if (paymentStatus === 'PAID' && booking.paymentStatus !== 'PAID') {
    await sendBookingConfirmationEmail(
      { ...updated, timeSlot: `${updated.startTime} - ${updated.endTime}` },
      updated.court
    );

    sendAdminNotification({
      type: 'BOOK_COURT',
      title: `Đặt Sân (Đã duyệt PAID): ${updated.court?.name || 'Sân bóng chuyền DVA'} (${updated.subCourt || 'Sân A'})`,
      code: updated.bookingCode || updated.id,
      customerName: updated.customerName,
      phone: updated.customerPhone,
      email: updated.customerEmail || undefined,
      amount: updated.totalPrice,
      transferContent: updated.transferContent || undefined,
      details: [
        {
          label: 'Sân đặt',
          value: `${updated.court?.name || 'Sân bóng chuyền DVA'}${updated.subCourt ? ` - ${updated.subCourt}` : ''}`,
        },
        { label: 'Ngày chơi', value: updated.bookingDate },
        { label: 'Khung giờ', value: `${updated.startTime} - ${updated.endTime}` },
        { label: 'Trạng thái', value: 'PAID (Nhân viên xác nhận)' },
        { label: 'Ghi chú', value: updated.notes || 'Không có' },
      ],
    }).catch((err) => console.error('[Admin Alert Error - Court Booking Status PAID]:', err?.message || err));
  }

  return toBookingDto(updated);
}

export async function confirmBookingPayment(id: string) {
  await releaseExpiredHolds();
  let booking = await prisma.booking.findUnique({ where: { id }, include: { court: true } });
  if (!booking) throw new HttpError(404, 'Booking not found');
  if (booking.paymentStatus === 'CANCELLED') {
    throw new HttpError(409, 'This reservation hold has expired or was cancelled. Please create a new booking.');
  }

  const wasAlreadyConfirmed = Boolean(booking.customerConfirmedAt);
  if (booking.paymentStatus === 'PENDING' && !booking.customerConfirmedAt) {
    booking = await prisma.booking.update({
      where: { id },
      data: { customerConfirmedAt: new Date(), holdExpiresAt: null },
      include: { court: true },
    });
    invalidateCache('bookings');
  }

  if (!wasAlreadyConfirmed) {
    await sendBookingConfirmationEmail(
      { ...booking, timeSlot: `${booking.startTime} - ${booking.endTime}` },
      booking.court
    );

    sendAdminNotification({
      type: 'BOOK_COURT',
      title: `Đặt Sân: ${booking.court?.name || 'Sân bóng chuyền DVA'} (${booking.subCourt || 'Sân A'})`,
      code: booking.bookingCode || booking.id,
      customerName: booking.customerName,
      phone: booking.customerPhone,
      email: booking.customerEmail || undefined,
      amount: booking.totalPrice,
      transferContent: booking.transferContent,
      details: [
        {
          label: 'Sân đặt',
          value: `${booking.court?.name || 'Sân bóng chuyền DVA'}${booking.subCourt ? ` - ${booking.subCourt}` : ''}`,
        },
        { label: 'Ngày chơi', value: booking.bookingDate },
        { label: 'Khung giờ', value: `${booking.startTime} - ${booking.endTime}` },
        { label: 'Trạng thái', value: 'Khách đã bấm xác nhận chuyển khoản' },
        { label: 'Ghi chú', value: booking.notes || 'Không có' },
      ],
    }).catch((err) => console.error('[Admin Alert Error - Court Booking Payment]:', err?.message || err));
  }

  return { success: true, booking: toBookingDto(booking) };
}

export async function updateBooking(id: string, data: Record<string, any>) {
  const existing = await prisma.booking.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Booking not found');

  const nextCourtId = data.courtId ?? existing.courtId;
  const nextDate = data.bookingDate ?? existing.bookingDate;
  const nextStart = data.startTime ?? existing.startTime;
  const nextEnd = data.endTime ?? existing.endTime;
  const nextStatus = data.paymentStatus ?? existing.paymentStatus;
  const nextSubCourt = data.subCourt !== undefined ? data.subCourt : existing.subCourt;

  if (toMinutes(nextEnd) <= toMinutes(nextStart)) {
    throw new HttpError(400, 'End time must be after start time.');
  }
  if (
    nextStatus !== 'CANCELLED' &&
    (await hasBookingConflict(nextCourtId, nextDate, nextStart, nextEnd, nextSubCourt, existing.id))
  ) {
    throw new HttpError(409, 'This court session slot overlaps with another booking.');
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      ...data,
      ...(data.courtPrice !== undefined ? { courtPrice: Math.round(Number(data.courtPrice)) } : {}),
      ...(data.addonsPrice !== undefined ? { addonsPrice: Math.round(Number(data.addonsPrice)) } : {}),
      ...(data.totalPrice !== undefined ? { totalPrice: Math.round(Number(data.totalPrice)) } : {}),
      ...(data.paymentStatus && data.paymentStatus !== 'PENDING' ? { holdExpiresAt: null } : {}),
    },
  });
  invalidateCache('bookings');
  return toBookingDto(updated);
}

export async function deleteBooking(id: string) {
  const existing = await prisma.booking.findUnique({ where: { id }, select: { id: true } });
  if (existing) {
    await prisma.booking.delete({ where: { id } });
    invalidateCache('bookings');
  }
  return { success: true, message: 'Booking deleted' };
}

export async function sendApprovedBookingEmail(
  id: string,
  payload: { recipientEmail: string; customerName?: string; isPaid: boolean; customNote?: string }
) {
  let booking = await prisma.booking.findUnique({ where: { id }, include: { court: true } });
  if (!booking) throw new HttpError(404, 'Booking not found');

  const cleanEmail = payload.recipientEmail.trim().toLowerCase();
  if (cleanEmail && cleanEmail !== (booking.customerEmail || '').trim().toLowerCase()) {
    booking = await prisma.booking.update({ where: { id }, data: { customerEmail: cleanEmail }, include: { court: true } });
    invalidateCache('bookings');
  }

  const dto = toBookingDto(booking);
  const { subject, html } = buildBookingApprovedEmail({
    bookingCode: dto.bookingCode,
    customerName: payload.customerName?.trim() || dto.customerName,
    customerPhone: dto.customerPhone,
    recipientEmail: cleanEmail,
    courtName: dto.courtName || booking.court?.name || 'BTL Thong Tin court',
    subCourt: dto.subCourt,
    bookingDate: dto.bookingDate,
    startTime: dto.startTime,
    endTime: dto.endTime,
    totalHours: dto.totalHours,
    addons: dto.addons,
    totalPrice: dto.totalPrice,
    isPaid: Boolean(payload.isPaid),
    customNote: payload.customNote,
    courtAddress: booking.court?.address || COURT_DEFAULT_ADDRESS,
    mapsUrl: COURT_DEFAULT_MAPS_URL,
  });

  if (!getResendApiKey()) throw new HttpError(503, 'RESEND_API_KEY chưa được cấu hình trên máy chủ.');
  const { data, error } = await getResendClient().emails.send({
    from: getSenderEmail(),
    to: cleanEmail,
    subject,
    html,
    replyTo: getAdminEmail(),
  });
  if (error) throw new HttpError(502, error.message || 'Không thể gửi email qua Resend.');

  return { success: true, emailId: data?.id, recipientEmail: cleanEmail, booking: dto };
}

// ============================================================================
// Training Courses & Registrations
// ============================================================================
async function hydrateCourseDtos(rows: any[]) {
  const ids = Array.from(new Set(rows.flatMap((c) => (Array.isArray(c.coachIds) && c.coachIds.length ? c.coachIds : c.coachId ? [c.coachId] : []))));
  if (!ids.length) return rows.map((c) => toCourseDto(c));
  const staff = await prisma.coachProfile.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, role: true, avatarUrl: true } });
  const byId = new Map(staff.map((s) => [s.id, s]));
  return rows.map((c) => toCourseDto(c, byId));
}

const normalizeCoachIds = (raw: unknown): string[] =>
  Array.isArray(raw) ? Array.from(new Set(raw.map((x) => String(x || '').trim()).filter(Boolean))).slice(0, 3) : [];

export async function listTrainingCourses(opts: { staff: boolean; all?: string; isActive?: string }) {
  const { staff, all, isActive } = opts;
  const loader = async () => {
    const where: Record<string, any> = {};
    if (!staff || all === 'false') {
      where.isActive = true;
    } else if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }
    const dbCourses = await prisma.trainingCourse.findMany({ where, orderBy: { createdAt: 'asc' } });
    return hydrateCourseDtos(dbCourses);
  };
  if (!staff || all === 'false') {
    return getOrSetCache('courses:public', 90_000, loader);
  }
  return loader();
}

export async function createTrainingCourse(data: Record<string, any>) {
  const coachIds = normalizeCoachIds(data.coachIds);
  const primary = coachIds[0] ? await prisma.coachProfile.findUnique({ where: { id: coachIds[0] }, select: { id: true, name: true, role: true } }) : null;
  const created = await prisma.trainingCourse.create({
    data: {
      id: `tc-${crypto.randomUUID()}`,
      title: data.title,
      level: data.level || 'JUNIOR',
      skillRankLabel: data.skillRankLabel ? String(data.skillRankLabel).trim() : null,
      tag: data.tag ?? null,
      targetAudience: data.targetAudience || '',
      price: Math.round(Number(data.price) || 0),
      priceUnit: data.priceUnit ?? null,
      schedule: data.schedule || '',
      duration: data.duration || '',
      coachId: primary?.id ?? null,
      coachIds,
      coachName: primary?.name || data.coachName || '',
      coachTitle: primary?.role || data.coachTitle || '',
      description: data.description || '',
      benefits: data.benefits || [],
      curriculum: data.curriculum || [],
      maxSlots: data.maxSlots || 20,
      enrolledSlots: data.enrolledSlots || 0,
      imageUrl: data.imageUrl ?? null,
    },
  });
  invalidateCache('courses');
  return (await hydrateCourseDtos([created]))[0];
}

export async function updateTrainingCourse(id: string, data: Record<string, any>) {
  const existing = await prisma.trainingCourse.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'Course not found');
  const coachPatch: Record<string, any> = {};
  if (data.coachIds !== undefined) {
    const coachIds = normalizeCoachIds(data.coachIds);
    const primary = coachIds[0] ? await prisma.coachProfile.findUnique({ where: { id: coachIds[0] }, select: { id: true, name: true, role: true } }) : null;
    coachPatch.coachIds = coachIds;
    coachPatch.coachId = primary?.id ?? null;
    if (primary) { coachPatch.coachName = primary.name; coachPatch.coachTitle = primary.role; }
  }
  const updated = await prisma.trainingCourse.update({
    where: { id },
    data: {
      ...data,
      ...coachPatch,
      ...(data.skillRankLabel !== undefined
        ? { skillRankLabel: data.skillRankLabel ? String(data.skillRankLabel).trim() : null }
        : {}),
      ...(data.price !== undefined ? { price: Math.round(Number(data.price)) } : {}),
    },
  });
  invalidateCache('courses');
  return (await hydrateCourseDtos([updated]))[0];
}

export async function toggleTrainingCourseVisibility(id: string, isActive?: boolean) {
  const existing = await prisma.trainingCourse.findUnique({ where: { id }, select: { id: true, isActive: true } });
  if (!existing) throw new HttpError(404, 'Course not found');
  const targetIsActive = typeof isActive === 'boolean' ? isActive : !existing.isActive;
  const updated = await prisma.trainingCourse.update({ where: { id }, data: { isActive: targetIsActive } });
  invalidateCache('courses');
  return (await hydrateCourseDtos([updated]))[0];
}

export async function deleteTrainingCourse(id: string) {
  const existing = await prisma.trainingCourse.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'Course not found');
  await prisma.trainingCourse.delete({ where: { id } });
  invalidateCache('courses');
  return { success: true, message: 'Course deleted' };
}

export async function listTrainingRegistrations() {
  const dbRegs = await prisma.trainingRegistration.findMany({ orderBy: { createdAt: 'desc' } });
  return dbRegs.map(toRegistrationDto);
}

export async function registerTraining(data: Record<string, any>) {
  const { courseId, fullName, phone, notes } = data;
  const email = (typeof data.email === 'string' ? data.email.trim() : '') || '';
  let course = await prisma.trainingCourse.findUnique({ where: { id: courseId } });
  if (!course) {
    course = await prisma.trainingCourse.findFirst({ orderBy: { createdAt: 'asc' } });
  }
  if (course && course.isActive === false) {
    throw new HttpError(400, 'This training course or scrimmage session is currently inactive and not accepting registrations.');
  }

  const packageName =
    (typeof data.packageName === 'string' && data.packageName.trim()) ||
    (typeof data.courseTitle === 'string' && data.courseTitle.trim()) ||
    course?.title ||
    '';

  const amount = Number(data.amount) || Number(data.price) || Number(course?.price) || 0;

  const rawLevel = (typeof data.level === 'string' && data.level.trim()) || data.experienceLevel || '';
  let level = 'Junior';
  const upperLevel = rawLevel.toUpperCase();
  if (upperLevel.includes('SENIOR')) level = 'Senior';
  else if (upperLevel.includes('YOUTH')) level = 'Youth';
  else if (upperLevel.includes('JUNIOR')) level = 'Junior';
  else if (rawLevel) level = rawLevel;

  const targetSkill = (typeof data.targetSkill === 'string' && data.targetSkill.trim()) || '';
  const position = (typeof data.position === 'string' && data.position.trim()) || '';
  const preferredTime =
    (typeof data.preferredTime === 'string' && data.preferredTime.trim()) ||
    (typeof data.preferredTimeSlot === 'string' && data.preferredTimeSlot.trim()) ||
    '';

  const cleanPhone = (phone || '').replace(/\D/g, '');
  const code =
    (typeof data.code === 'string' && data.code.trim()) ||
    (typeof data.registrationCode === 'string' && data.registrationCode.trim()) ||
    `TR-${Date.now().toString().slice(-6)}`;

  const courseMeta = {
    id: course?.id || courseId,
    title: packageName || course?.title,
    level: course?.level,
    tag: course?.tag,
    priceUnit: course?.priceUnit,
  };
  const resolvedPkgType = resolveTrainingPackageType(courseMeta);
  const packageCode = resolveTrainingPackageCode(courseMeta, level);
  const transferContent =
    (typeof data.transferContent === 'string' && data.transferContent.trim()) ||
    formatTrainingTransferContent(packageCode, cleanPhone);

  const incomingDetails = sanitizePackageDetails(data.packageDetails);
  const persistedDetails: TrainingPackageDetails = {
    ...(incomingDetails || { packageType: resolvedPkgType }),
    packageType: incomingDetails?.packageType || resolvedPkgType,
    registrationCode: code,
    transferContent,
    amount: Number(amount) || 0,
    ...(position && !incomingDetails?.primaryPosition && resolvedPkgType === 'OPEN_SCRIMMAGE'
      ? { primaryPosition: position }
      : {}),
    ...(targetSkill && !incomingDetails?.targetSkill && resolvedPkgType === 'PRIVATE_COACHING'
      ? { targetSkill }
      : {}),
  };

  const created = course
    ? await prisma.trainingRegistration.create({
        data: {
          id: `tr-${crypto.randomUUID()}`,
          courseId: course.id,
          courseTitle: packageName || 'Khóa học bóng chuyền DVA',
          fullName: fullName || '',
          email,
          phone: phone || '',
          experienceLevel: level,
          preferredTimeSlot: preferredTime || 'Tối Thứ 2 (19:00 - 21:30)',
          notes: notes ?? null,
          packageDetails: persistedDetails as any,
          status: 'PENDING',
        },
      })
    : {
        id: `tr-${crypto.randomUUID()}`,
        courseId,
        courseTitle: packageName || 'Khóa học bóng chuyền DVA',
        fullName: fullName || '',
        email,
        phone: phone || '',
        experienceLevel: level,
        preferredTimeSlot: preferredTime || 'Tối Thứ 2 (19:00 - 21:30)',
        notes: notes ?? null,
        packageDetails: persistedDetails,
        status: 'PENDING' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

  const sheetRow = buildDangKyKhoaHocSheetRow({
    registrationCode: code,
    packageName,
    fullName: fullName || '',
    phone: phone || '',
    email: email || '',
    level,
    preferredTime: preferredTime || '',
    amount: Number(amount) || 0,
    transferContent,
    details: persistedDetails,
    notes: notes || '',
    status: 'Pending',
  });

  dispatchGoogleSheetsWebhookAsync('Training_Registrations', 'DangKyKhoaHoc', {
    sheetName: 'DangKyKhoaHoc',
    data: sheetRow,
  });

  const specificSummary =
    persistedDetails.packageType === 'FULL_TEAM_SCRIMMAGE'
      ? [persistedDetails.teamName && `Team: ${persistedDetails.teamName}`, formatRosterForSheet(persistedDetails.roster)]
          .filter(Boolean)
          .join(' — ')
      : getPackageSpecificFields(persistedDetails).map((f) => f.value).join(' · ') || targetSkill || position || '';

  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    sendTrainingRegistrationEmail({
      orderCode: code,
      code,
      packageName,
      fullName,
      email,
      phone,
      level,
      preferredTime,
      targetSkill: specificSummary,
      position: persistedDetails.primaryPosition || position,
      notes,
      amount,
      transferContent,
      packageDetails: persistedDetails,
    }).catch((mailError: any) => {
      console.warn('[Training Mailer Warning]:', mailError?.message || mailError);
    });
  }

  sendAdminNotification({
    type: 'TRAINING',
    title: `Gói Tập: ${packageName}`,
    code,
    customerName: fullName || '',
    phone: phone || '',
    email: email || undefined,
    amount: Number(amount) || 0,
    transferContent,
    details: [
      { label: 'Gói tập', value: packageName },
      { label: 'Cấp độ', value: level },
      { label: 'Khung giờ', value: preferredTime || 'Linh hoạt' },
      ...(persistedDetails.teamName ? [{ label: 'Tên Team', value: persistedDetails.teamName }] : []),
      { label: 'Chi tiết gói / Vị trí / Mục tiêu', value: specificSummary || 'N/A' },
      { label: 'Ghi chú', value: notes || 'Không có' },
    ],
  }).catch((err) => console.error('[Admin Alert Error - Training]:', err?.message || err));

  return {
    ...toRegistrationDto(created),
    code,
    registrationCode: code,
    transferContent,
  };
}

export async function updateTrainingRegistrationStatus(
  id: string,
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
) {
  const existing = await prisma.trainingRegistration.findUnique({ where: { id }, include: { course: { select: { price: true, title: true } } } });
  if (!existing) throw new HttpError(404, 'Registration not found');
  const updated = await prisma.trainingRegistration.update({ where: { id }, data: { status } });
  const details = sanitizePackageDetails(existing.packageDetails);
  dispatchGoogleSheetsWebhookAsync('Training_Registrations', 'DangKyKhoaHoc', {
    sheetName: 'DangKyKhoaHoc',
    data: buildDangKyKhoaHocSheetRow({
      registrationCode: details?.registrationCode || id.slice(0, 10).toUpperCase(),
      packageName: existing.courseTitle || existing.course?.title || '', fullName: existing.fullName,
      phone: existing.phone || '', email: existing.email || '', level: existing.experienceLevel || '',
      preferredTime: existing.preferredTimeSlot || '', amount: status === 'CANCELLED' ? 0 : (details?.amount ?? existing.course?.price ?? 0),
      transferContent: details?.transferContent || '', details, notes: existing.notes || '', status,
    }),
  });
  return toRegistrationDto(updated);
}

export async function updateTrainingRegistration(id: string, data: Record<string, any>) {
  const existing = await prisma.trainingRegistration.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Registration not found');

  const updateData: Record<string, any> = {};

  if (data.courseId !== undefined && data.courseId !== existing.courseId) {
    const course = await prisma.trainingCourse.findUnique({
      where: { id: data.courseId },
      select: { id: true, title: true },
    });
    if (!course) throw new HttpError(400, 'Selected training course not found');
    updateData.courseId = course.id;
    updateData.courseTitle =
      typeof data.courseTitle === 'string' && data.courseTitle.trim()
        ? data.courseTitle.trim()
        : course.title;
  } else if (data.courseTitle !== undefined) {
    updateData.courseTitle = data.courseTitle;
  }

  if (data.fullName !== undefined) updateData.fullName = data.fullName;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email;

  const rawLevel =
    data.experienceLevel !== undefined
      ? data.experienceLevel
      : data.level !== undefined
        ? data.level
        : undefined;
  if (rawLevel !== undefined) {
    const upper = String(rawLevel).trim().toUpperCase();
    if (upper === 'SENIOR') updateData.experienceLevel = 'Senior';
    else if (upper === 'JUNIOR') updateData.experienceLevel = 'Junior';
    else if (upper === 'YOUTH') updateData.experienceLevel = 'Youth';
    else updateData.experienceLevel = String(rawLevel).trim();
  }

  const rawSlot =
    data.preferredTimeSlot !== undefined
      ? data.preferredTimeSlot
      : data.preferredTime !== undefined
        ? data.preferredTime
        : undefined;
  if (rawSlot !== undefined) updateData.preferredTimeSlot = rawSlot;

  if (data.notes !== undefined) {
    updateData.notes = data.notes === '' ? null : data.notes;
  }

  if (data.packageDetails !== undefined) {
    updateData.packageDetails = data.packageDetails === null ? null : sanitizePackageDetails(data.packageDetails);
  }

  if (data.status !== undefined) updateData.status = data.status;

  if (Object.keys(updateData).length === 0) {
    return toRegistrationDto(existing);
  }

  const updated = await prisma.trainingRegistration.update({
    where: { id },
    data: updateData,
  });
  return toRegistrationDto(updated);
}

export async function deleteTrainingRegistration(id: string) {
  const existing = await prisma.trainingRegistration.findUnique({ where: { id }, select: { id: true } });
  if (existing) await prisma.trainingRegistration.delete({ where: { id } });
  return { success: true, message: 'Registration deleted' };
}

export async function sendTrainingRegistrationCourtGuide(id: string, opts: { courtName?: string; courtAddress?: string; mapsUrl?: string; gateImageUrl?: string; entryNote?: string; customNote?: string } = {}) {
  const reg = await prisma.trainingRegistration.findUnique({ where: { id }, include: { course: { select: { price: true, title: true } } } });
  if (!reg) throw new HttpError(404, 'Không tìm thấy đơn đăng ký.');
  const email = (reg.email || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Đơn đăng ký này chưa có địa chỉ email khách hàng');
  const details = sanitizePackageDetails(reg.packageDetails);
  const registrationCode = details?.registrationCode || reg.id.slice(0, 10).toUpperCase();
  const sent = await sendTrainingCourtGuideEmail({
    email, phone: reg.phone || '', fullName: reg.fullName, registrationCode,
    packageName: reg.courseTitle || reg.course?.title || 'Gói tập / Scrimmage DVA',
    level: reg.experienceLevel || 'Intermediate', preferredTime: reg.preferredTimeSlot || 'Linh hoạt',
    fee: details?.amount ?? reg.course?.price ?? 0,
    courtName: opts.courtName?.trim() || 'Nhà thi đấu Thông Tin (Sân BTL Thông Tin)',
    courtAddress: opts.courtAddress?.trim() || COURT_DEFAULT_ADDRESS,
    mapsUrl: opts.mapsUrl?.trim() || COURT_DEFAULT_MAPS_URL,
    gateImageUrl: opts.gateImageUrl?.trim() || COURT_GATE_IMAGE,
    entryNote: opts.entryNote, customNote: opts.customNote, packageDetails: details,
  });
  return { success: true, email, registrationCode, emailId: sent.id };
}

const syncTrainingRefundSheet = (reg: any, details: TrainingPackageDetails | null, status: string, notes: string) =>
  dispatchGoogleSheetsWebhookAsync('Training_Registrations', 'DangKyKhoaHoc', {
    sheetName: 'DangKyKhoaHoc',
    data: buildDangKyKhoaHocSheetRow({
      registrationCode: details?.registrationCode || reg.id.slice(0, 10).toUpperCase(),
      packageName: reg.courseTitle || reg.course?.title || 'Open Scrimmage DVA', fullName: reg.fullName,
      phone: reg.phone || '', email: reg.email || '', level: reg.experienceLevel || 'Senior',
      preferredTime: reg.preferredTimeSlot || '', amount: 0, transferContent: details?.transferContent || '',
      details, notes, status,
    }),
  });

export async function sendTrainingRegistrationFullSlotRejection(
  id: string,
  opts: { resolutionType?: 'REFUND' | 'ROLLOVER' | 'NOT_PAID'; nextAvailableNote?: string; memberRegisterUrl?: string; clientBaseUrl?: string } = {}
) {
  const reg = await prisma.trainingRegistration.findUnique({ where: { id }, include: { course: { select: { price: true, title: true } } } });
  if (!reg) throw new HttpError(404, 'Không tìm thấy đơn đăng ký.');
  const email = (reg.email || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Đơn đăng ký này chưa có địa chỉ email khách hàng');
  const details = sanitizePackageDetails(reg.packageDetails);
  const registrationCode = details?.registrationCode || reg.id.slice(0, 10).toUpperCase();
  const resolutionType = opts.resolutionType || 'REFUND';
  const packageName = reg.courseTitle || reg.course?.title || 'Open Scrimmage DVA';
  const fee = details?.amount ?? reg.course?.price ?? 0;
  const clientBaseUrl = (opts.clientBaseUrl || process.env.FRONTEND_URL || 'https://dva-volleyball-hanoi.com').replace(/\/+$/, '');
  const sent = await sendTrainingFullSlotRejectionEmail({ email, fullName: reg.fullName, registrationCode, packageName, preferredTime: reg.preferredTimeSlot || 'Linh hoạt', fee, resolutionType, nextAvailableNote: opts.nextAvailableNote, memberRegisterUrl: opts.memberRegisterUrl?.trim() || `${clientBaseUrl}/register`, clientBaseUrl });
  const nextDetails = resolutionType === 'REFUND' ? sanitizePackageDetails({ ...(details || { packageType: resolveTrainingPackageType({ id: reg.courseId, title: packageName }) }), registrationCode, amount: fee, refund: { ...(details?.refund || {}), status: details?.refund?.status === 'COMPLETED' ? 'COMPLETED' : 'ELIGIBLE' } }) : details;
  await prisma.trainingRegistration.update({ where: { id }, data: { status: 'CANCELLED', ...(nextDetails ? { packageDetails: nextDetails as any } : {}) } });
  const lbl = resolutionType === 'REFUND' ? 'Hoàn tiền 100%' : resolutionType === 'ROLLOVER' ? 'Bảo lưu buổi sau' : 'Chưa CK';
  syncTrainingRefundSheet(reg, nextDetails, `CANCELLED (Full Slot - ${lbl})`, opts.nextAvailableNote?.trim() || reg.notes || '');
  return { success: true, email, registrationCode, status: 'CANCELLED' as const, packageDetails: nextDetails, emailId: sent.id };
}

const maskAcct = (s?: string) => (!s ? '' : s.length <= 6 ? `${s.slice(0, 2)}***` : `${s.slice(0, 3)}***${s.slice(-3)}`);
async function findRegByRefundCode(rawCode: string) {
  const code = rawCode.trim(), up = code.toUpperCase();
  const rows = await prisma.trainingRegistration.findMany({ include: { course: { select: { price: true, title: true } } }, orderBy: { createdAt: 'desc' }, take: 300 });
  return rows.find((r) => r.id === code || r.id.slice(0, 10).toUpperCase() === up || (sanitizePackageDetails(r.packageDetails)?.registrationCode || '').toUpperCase() === up) || null;
}

export async function getPublicRefundRequestInfo(code: string) {
  const reg = await findRegByRefundCode(code), details = sanitizePackageDetails(reg?.packageDetails);
  if (!reg || reg.status !== 'CANCELLED' || !details?.refund) throw new HttpError(404, 'Mã đơn không hợp lệ hoặc không thuộc diện hoàn tiền.');
  const r = details.refund;
  return {
    registrationCode: details.registrationCode || reg.id.slice(0, 10).toUpperCase(),
    maskedName: reg.fullName.trim().split(/\s+/).map((w, i, a) => (i < a.length - 1 ? w : `${w[0]}***`)).join(' '),
    packageName: reg.courseTitle || reg.course?.title || 'Open Scrimmage DVA', fee: details.amount ?? reg.course?.price ?? 0, refundStatus: r.status,
    bankInfo: r.accountNumber ? { bankCode: r.bankCode, bankName: r.bankName, accountNumber: maskAcct(r.accountNumber), accountHolder: r.accountHolder, requestedAt: r.requestedAt, completedAt: r.completedAt } : undefined,
  };
}

export async function submitPublicRefundRequest(code: string, body: { bankCode: string; bankName: string; accountNumber: string; accountHolder: string }) {
  const reg = await findRegByRefundCode(code), details = sanitizePackageDetails(reg?.packageDetails);
  if (!reg || reg.status !== 'CANCELLED' || !details?.refund) throw new HttpError(404, 'Mã đơn không hợp lệ hoặc không thuộc diện hoàn tiền.');
  if (details.refund.status !== 'ELIGIBLE') throw new HttpError(409, 'Yêu cầu hoàn tiền cho đơn này đã được ghi nhận trước đó.');
  const accountNumber = body.accountNumber.replace(/\D/g, '');
  if (accountNumber.length < 5) throw new HttpError(400, 'Số tài khoản ngân hàng không hợp lệ.');
  const accountHolder = body.accountHolder.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').toUpperCase().replace(/\s+/g, ' ').trim();
  const registrationCode = details.registrationCode || reg.id.slice(0, 10).toUpperCase(), packageName = reg.courseTitle || reg.course?.title || 'Open Scrimmage DVA', fee = details.amount ?? reg.course?.price ?? 0;
  const refund = { status: 'REQUESTED' as const, bankCode: body.bankCode.trim().toUpperCase(), bankName: body.bankName.trim(), accountNumber, accountHolder, requestedAt: new Date().toISOString() };
  const nextDetails = sanitizePackageDetails({ ...details, registrationCode, amount: fee, refund })!;
  await prisma.trainingRegistration.update({ where: { id: reg.id }, data: { packageDetails: nextDetails as any } });
  syncTrainingRefundSheet(reg, nextDetails, 'Chờ hoàn tiền', `Hoàn tiền: ${refund.bankName} (${refund.bankCode}) - ${accountNumber} - ${accountHolder}`);
  sendAdminRefundRequestEmail({ registrationCode, fullName: reg.fullName, phone: reg.phone || '', email: reg.email || '', packageName, fee, bankCode: refund.bankCode, bankName: refund.bankName, accountNumber, accountHolder, qrUrl: buildRefundVietQrUrl(refund.bankCode, accountNumber, fee, registrationCode, accountHolder) }).catch(() => {});
  return getPublicRefundRequestInfo(registrationCode);
}

export async function markTrainingRegistrationRefundCompleted(id: string) {
  const reg = await prisma.trainingRegistration.findUnique({ where: { id }, include: { course: { select: { price: true, title: true } } } });
  const details = sanitizePackageDetails(reg?.packageDetails);
  if (!reg || !details?.refund) throw new HttpError(404, 'Không tìm thấy thông tin hoàn tiền của đơn này.');
  const nextDetails = sanitizePackageDetails({ ...details, refund: { ...details.refund, status: 'COMPLETED', completedAt: new Date().toISOString() } })!;
  const updated = await prisma.trainingRegistration.update({ where: { id }, data: { packageDetails: nextDetails as any } });
  const r = nextDetails.refund!;
  syncTrainingRefundSheet(reg, nextDetails, 'Đã hoàn tiền', `Đã hoàn tiền: ${r.bankName || ''} - ${r.accountNumber || ''} - ${r.accountHolder || ''}`);
  return toRegistrationDto(updated);
}

// ============================================================================
// Guest Sessions (Drop-in Pass)
// ============================================================================
async function generateUniqueGuestSessionTransferContent(
  fullName: string,
  sessionDate: string,
  sessionTime: string,
  position: string
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateGuestSessionTransferDescription(fullName, sessionDate, sessionTime, position);
    const exists = await prisma.guestSession.findUnique({
      where: { transferContent: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  return `${generateGuestSessionTransferDescription(fullName, sessionDate, sessionTime, position)} ${crypto.randomInt(100, 999)}`;
}

const GUEST_SESSION_STATUS_FILTERS: readonly GuestSessionPaymentStatus[] = [
  'PENDING',
  'PAID',
  'CANCELLED',
  'CREDITED',
  'USED_CREDIT',
];

export async function listGuestSessions(statusFilter?: string) {
  const where =
    statusFilter && (GUEST_SESSION_STATUS_FILTERS as readonly string[]).includes(statusFilter)
      ? { paymentStatus: statusFilter as GuestSessionPaymentStatus }
      : undefined;
  const rows = await prisma.guestSession.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return rows.map(toGuestSessionDto);
}

export async function updateGuestSessionStatus(id: string, paymentStatus: 'PENDING' | 'PAID' | 'CANCELLED') {
  const existing = await prisma.guestSession.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Guest session not found');
  if (existing.paymentStatus === 'CREDITED' || existing.paymentStatus === 'USED_CREDIT') {
    throw new HttpError(400, 'Không thể đổi trạng thái trực tiếp phiên đang/đã dùng bảo lưu');
  }
  if (existing.paymentStatus === 'CANCELLED' && paymentStatus === 'PAID') {
    throw new HttpError(400, 'Không thể đánh dấu đã thanh toán cho phiên đã bị hủy');
  }
  const updated = await prisma.guestSession.update({
    where: { id },
    data: {
      paymentStatus,
      paidAt: paymentStatus === 'PAID' ? (existing.paidAt ?? new Date()) : null,
    },
  });
  return toGuestSessionDto(updated);
}

export async function creditGuestSession(id: string, creditNote?: string) {
  const existing = await prisma.guestSession.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Guest session not found');
  if (existing.paymentStatus !== 'PAID') {
    throw new HttpError(400, 'Chỉ có thể chuyển bảo lưu các phiên đang ở trạng thái PAID');
  }
  const amount = Math.max(0, Number(existing.amount) || 0);
  if (amount <= 0) {
    throw new HttpError(400, 'Không thể bảo lưu phiên có mức phí 0đ');
  }

  const trimmedNote = (creditNote || '').trim() || 'Bảo lưu phí sang buổi tập sau';
  const result = await prisma.guestSession.updateMany({
    where: { id, paymentStatus: 'PAID' },
    data: {
      paymentStatus: 'CREDITED',
      creditRemaining: amount,
      creditNote: trimmedNote,
    },
  });
  if (result.count === 0) {
    throw new HttpError(409, 'Trạng thái phiên vừa thay đổi, vui lòng tải lại');
  }

  const updated = await prisma.guestSession.findUnique({ where: { id } });
  if (!updated) throw new HttpError(404, 'Guest session not found');
  return toGuestSessionDto(updated);
}

export async function applyGuestSessionCredit(
  targetId: string,
  sourceSessionId?: string
): Promise<GuestSessionApplyCreditResult> {
  const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
  const appendNote = (prev: string | null | undefined, line: string) =>
    prev && prev.trim() ? `${prev.trim()} | ${line}` : line;

  return prisma.$transaction(async (tx) => {
    const target = await tx.guestSession.findUnique({ where: { id: targetId } });
    if (!target) {
      throw new HttpError(404, 'Không tìm thấy đơn Guest Session cần cấn trừ');
    }
    if (target.paymentStatus !== 'PENDING') {
      throw new HttpError(400, 'Chỉ có thể áp dụng cấn trừ bảo lưu cho đơn đang ở trạng thái PENDING');
    }
    const newFee = Math.max(0, Number(target.amount) || 0);
    if (newFee <= 0) {
      throw new HttpError(400, 'Đơn mới có mức phí 0đ nên không cần cấn trừ bảo lưu');
    }

    let source;
    if (sourceSessionId) {
      source = await tx.guestSession.findUnique({ where: { id: sourceSessionId } });
      if (!source || source.id === target.id) {
        throw new HttpError(404, 'Không tìm thấy đơn bảo lưu nguồn hợp lệ');
      }
      if (source.paymentStatus !== 'CREDITED') {
        throw new HttpError(400, 'Đơn bảo lưu nguồn không còn ở trạng thái CREDITED');
      }
      if (!isSameGuestIdentity(target, source)) {
        throw new HttpError(400, 'Đơn bảo lưu nguồn không khớp Email hoặc SĐT của khách hàng này');
      }
    } else {
      const candidates = await tx.guestSession.findMany({
        where: { paymentStatus: 'CREDITED', id: { not: target.id } },
        orderBy: { createdAt: 'asc' },
      });
      source = candidates.find((c) => getGuestCreditBalance(c) > 0 && isSameGuestIdentity(target, c));
      if (!source) {
        throw new HttpError(404, 'Khách hàng này không có khoản bảo lưu nào khả dụng');
      }
    }

    const availableCredit = getGuestCreditBalance(source);
    if (availableCredit <= 0) {
      throw new HttpError(400, 'Đơn bảo lưu nguồn đã hết số dư khả dụng');
    }

    const now = new Date();
    let outcome: GuestSessionApplyCreditResult['outcome'];
    let appliedAmount: number;
    let remainingFee = 0;
    let remainingCredit = 0;

    if (availableCredit === newFee) {
      // Case 1: creditAmount === newFee -> source USED_CREDIT, target PAID (full credit)
      outcome = 'FULL_EXACT';
      appliedAmount = newFee;
      remainingFee = 0;
      remainingCredit = 0;

      const srcRes = await tx.guestSession.updateMany({
        where: {
          id: source.id,
          paymentStatus: 'CREDITED',
          creditRemaining: source.creditRemaining,
        },
        data: {
          paymentStatus: 'USED_CREDIT',
          creditRemaining: 0,
          creditNote: appendNote(
            source.creditNote,
            `Đã dùng bảo lưu ${formatVnd(appliedAmount)} cho buổi ${target.sessionDate}`
          ),
        },
      });
      if (srcRes.count === 0) {
        throw new HttpError(409, 'Khoản bảo lưu vừa được sử dụng bởi thao tác khác, vui lòng tải lại');
      }

      const tgtRes = await tx.guestSession.updateMany({
        where: { id: target.id, paymentStatus: 'PENDING', amount: target.amount },
        data: {
          paymentStatus: 'PAID',
          paidAt: now,
          appliedFromBookingId: source.id,
          creditNote: appendNote(
            target.creditNote,
            `Cấn trừ bảo lưu ${formatVnd(appliedAmount)} từ buổi ${source.sessionDate}`
          ),
        },
      });
      if (tgtRes.count === 0) {
        throw new HttpError(409, 'Đơn đích vừa thay đổi trạng thái, vui lòng tải lại');
      }
    } else if (availableCredit < newFee) {
      // Case 2: creditAmount < newFee -> source USED_CREDIT, target stays PENDING with reduced amount
      outcome = 'PARTIAL_TOPUP';
      appliedAmount = availableCredit;
      remainingFee = newFee - availableCredit;
      remainingCredit = 0;

      const srcRes = await tx.guestSession.updateMany({
        where: {
          id: source.id,
          paymentStatus: 'CREDITED',
          creditRemaining: source.creditRemaining,
        },
        data: {
          paymentStatus: 'USED_CREDIT',
          creditRemaining: 0,
          creditNote: appendNote(
            source.creditNote,
            `Đã dùng hết bảo lưu ${formatVnd(appliedAmount)} cho buổi ${target.sessionDate}`
          ),
        },
      });
      if (srcRes.count === 0) {
        throw new HttpError(409, 'Khoản bảo lưu vừa được sử dụng bởi thao tác khác, vui lòng tải lại');
      }

      const tgtRes = await tx.guestSession.updateMany({
        where: { id: target.id, paymentStatus: 'PENDING', amount: target.amount },
        data: {
          amount: remainingFee,
          // Keep appliedFromBookingId null so the remaining top-up cash counts once when later marked PAID
          creditNote: appendNote(
            target.creditNote,
            `Đã cấn trừ ${formatVnd(appliedAmount)} bảo lưu (buổi ${source.sessionDate}), còn thu thêm ${formatVnd(remainingFee)}`
          ),
        },
      });
      if (tgtRes.count === 0) {
        throw new HttpError(409, 'Đơn đích vừa thay đổi trạng thái, vui lòng tải lại');
      }
    } else {
      // Case 3: creditAmount > newFee -> target PAID (full credit), source stays CREDITED with remainder
      outcome = 'FULL_WITH_REMAINDER';
      appliedAmount = newFee;
      remainingFee = 0;
      remainingCredit = availableCredit - newFee;

      const srcRes = await tx.guestSession.updateMany({
        where: {
          id: source.id,
          paymentStatus: 'CREDITED',
          creditRemaining: source.creditRemaining,
        },
        data: {
          paymentStatus: 'CREDITED',
          creditRemaining: remainingCredit,
          creditNote: appendNote(
            source.creditNote,
            `Đã cấn trừ ${formatVnd(appliedAmount)} cho buổi ${target.sessionDate} (còn bảo lưu ${formatVnd(remainingCredit)})`
          ),
        },
      });
      if (srcRes.count === 0) {
        throw new HttpError(409, 'Khoản bảo lưu vừa được sử dụng bởi thao tác khác, vui lòng tải lại');
      }

      const tgtRes = await tx.guestSession.updateMany({
        where: { id: target.id, paymentStatus: 'PENDING', amount: target.amount },
        data: {
          paymentStatus: 'PAID',
          paidAt: now,
          appliedFromBookingId: source.id,
          creditNote: appendNote(
            target.creditNote,
            `Cấn trừ bảo lưu ${formatVnd(appliedAmount)} từ buổi ${source.sessionDate}`
          ),
        },
      });
      if (tgtRes.count === 0) {
        throw new HttpError(409, 'Đơn đích vừa thay đổi trạng thái, vui lòng tải lại');
      }
    }

    const [updatedSource, updatedTarget] = await Promise.all([
      tx.guestSession.findUniqueOrThrow({ where: { id: source.id } }),
      tx.guestSession.findUniqueOrThrow({ where: { id: target.id } }),
    ]);

    return {
      outcome,
      appliedAmount,
      remainingFee,
      remainingCredit,
      sourceSession: toGuestSessionDto(updatedSource),
      targetSession: toGuestSessionDto(updatedTarget),
    };
  });
}

export async function deleteGuestSession(id: string) {
  const existing = await prisma.guestSession.findUnique({ where: { id }, select: { id: true } });
  if (existing) await prisma.guestSession.delete({ where: { id } });
  return { success: true, message: 'Guest session deleted' };
}

export async function createAndSendGuestSessionEmail(data: Record<string, any>) {
  const toOptionalMetric = (v: unknown): number | null => {
    if (v === undefined || v === null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const guestEmail = data.guestEmail;
  const fullName = data.fullName;
  const phone = data.phone;
  const position = (data.position || 'OH').toUpperCase();
  const positionPrivilege = data.positionPrivilege || 'FIXED';
  const level = data.level || 'All Levels';
  const sessionDate = data.sessionDate;
  const sessionTime = data.sessionTime || '19:30 - 21:30';
  const amount = Math.round(Number(data.amount));
  const alreadyPaid = Boolean(data.alreadyPaid);
  const forceDuplicate = Boolean(data.forceDuplicate);

  if (!forceDuplicate) {
    const existingDuplicate = await prisma.guestSession.findFirst({
      where: { guestEmail, sessionDate, sessionTime, paymentStatus: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'desc' },
    });
    if (existingDuplicate) {
      return {
        duplicateDetected: true as const,
        existingSession: toGuestSessionDto(existingDuplicate),
        error: `Khách ${guestEmail} đã được gửi email cho ca ${sessionDate} (${sessionTime}). Xác nhận gửi lại nếu bạn muốn tạo thêm lượt mới.`,
      };
    }
  }

  const courtAddress = data.courtAddress || '155 Trường Chinh, Thanh Xuân, Hà Nội';
  const notes = data.notes || undefined;
  const transferContent = await generateUniqueGuestSessionTransferContent(
    fullName,
    sessionDate,
    sessionTime,
    position
  );

  const now = new Date();
  const createdSession = await prisma.guestSession.create({
    data: {
      id: `gs-${crypto.randomUUID()}`,
      guestName: fullName,
      guestEmail,
      phone,
      height: toOptionalMetric(data.height),
      weight: toOptionalMetric(data.weight),
      position,
      positionPrivilege,
      level,
      sessionDate,
      sessionTime,
      courtAddress,
      amount,
      transferContent,
      paymentStatus: alreadyPaid ? 'PAID' : 'PENDING',
      notes: notes || null,
      paidAt: alreadyPaid ? now : null,
      emailSentAt: now,
    },
  });

  const payload: GuestSessionEmailPayload = {
    guestEmail,
    fullName,
    phone,
    height: data.height,
    weight: data.weight,
    position,
    positionPrivilege,
    level,
    sessionDate,
    sessionTime,
    courtAddress,
    amount,
    transferContent,
    notes,
    alreadyPaid,
  };

  sendGuestSessionEmail(payload).catch((err: any) => {
    console.warn('[Admin Guest Session Email Fire-and-Forget Error]:', err?.message || err);
  });

  return {
    duplicateDetected: false as const,
    success: true,
    message: alreadyPaid
      ? 'Đã ghi nhận thanh toán PAID và phát hành email session cho khách!'
      : 'Đã lưu Guest Session (PENDING) và gửi email thông tin cho khách thành công!',
    guestSession: toGuestSessionDto(createdSession),
  };
}

// ============================================================================
// VietQR & Bank Payment Webhook Reconciliation
// ============================================================================
export function generateVietQrPayload(amount: number, bookingCode?: string, description?: string) {
  const code = bookingCode || `DVA-TT-${Date.now().toString().slice(-4)}`;
  const qrUrl = `https://img.vietqr.io/image/${env.bank.id}-${env.bank.accountNo}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(code)}&accountName=${encodeURIComponent(env.bank.accountName)}`;
  return {
    bankId: env.bank.id,
    bankName: 'Ngân hàng Quân Đội (MB Bank)',
    accountNo: env.bank.accountNo,
    accountName: env.bank.accountName,
    amount,
    bookingCode: code,
    description: description || `Thanh toán đặt sân ${code}`,
    qrUrl,
  };
}

export async function processPaymentWebhook(rawBody: any) {
  const rawPayload =
    Array.isArray(rawBody?.data) && rawBody.data.length > 0 ? rawBody.data[0] : (rawBody ?? {});
  const content = String(rawPayload.content ?? rawPayload.description ?? rawPayload.addInfo ?? '').trim();
  const amount = Number(rawPayload.amount ?? rawPayload.transferAmount ?? 0);
  const transactionDate = rawPayload.transactionDate ?? rawPayload.when ?? new Date().toISOString();

  const hyphenMatch = content.match(/DVA-[A-Z0-9]+(?:-[A-Z0-9]+)*/i);
  const spacedCodeMatch = content.match(/DVA[\s-]*([A-Z]{2,3})[\s-]*(\d{8})[\s-]*(\d{4})/i);
  const extractedBookingCode = spacedCodeMatch
    ? `DVA-${spacedCodeMatch[1].toUpperCase()}-${spacedCodeMatch[2]}-${spacedCodeMatch[3]}`
    : hyphenMatch
      ? hyphenMatch[0].toUpperCase()
      : null;

  const hasDvaKeyword = /\b(DVA|SCRIM)\b/i.test(content) || Boolean(extractedBookingCode);
  if (!hasDvaKeyword) {
    return { statusCode: 200, body: { success: true, message: 'Transaction ignored' } };
  }

  await releaseExpiredHolds();
  let booking = extractedBookingCode
    ? await prisma.booking.findFirst({
        where: { bookingCode: { equals: extractedBookingCode, mode: 'insensitive' } },
        include: { court: true },
      })
    : null;

  const normalizedContent = content.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

  if (!booking) {
    const pendingBookings = await prisma.booking.findMany({
      where: { paymentStatus: 'PENDING' },
      select: { id: true, bookingCode: true, transferContent: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const matchedBookingId = pendingBookings.find((b) => {
      const cleanCode = b.bookingCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const cleanTransfer = (b.transferContent || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      return (cleanCode && normalizedContent.includes(cleanCode)) || (cleanTransfer && normalizedContent.includes(cleanTransfer));
    })?.id;

    if (matchedBookingId) {
      booking = await prisma.booking.findUnique({ where: { id: matchedBookingId }, include: { court: true } });
    }
  }

  if (!booking) {
    // Fallback 1: DVA Shop Order
    const pendingOrders = await prisma.order.findMany({
      where: { status: 'PENDING' },
      select: { id: true, orderCode: true, transferContent: true, totalAmount: true, customerConfirmedAt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const matchedOrder = pendingOrders.find((o) => {
      const cleanCode = o.orderCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const cleanTransfer = (o.transferContent || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      return (cleanCode && normalizedContent.includes(cleanCode)) || (cleanTransfer && normalizedContent.includes(cleanTransfer));
    });

    if (matchedOrder) {
      if (!Number.isFinite(amount) || amount < matchedOrder.totalAmount) {
        return { statusCode: 200, body: { success: false, message: 'Insufficient payment amount for Shop order' } };
      }
      const parsedTxDate = transactionDate ? new Date(transactionDate) : new Date();
      const confirmedAt = Number.isNaN(parsedTxDate.getTime()) ? new Date() : parsedTxDate;

      const updatedOrderRaw = await prisma.order.update({
        where: { id: matchedOrder.id },
        data: { status: 'PAID', customerConfirmedAt: matchedOrder.customerConfirmedAt ?? confirmedAt },
        include: { items: true },
      });
      dispatchGoogleSheetsWebhookAsync(
        'Store_Orders',
        'DonHang_Shop',
        buildShopOrderSheetPayload(toOrderDto(updatedOrderRaw), 'PAID (Đã thanh toán tự động qua Webhook)')
      );
      return { statusCode: 200, body: { success: true, message: 'Shop order payment processed automatically via webhook' } };
    }

    // Fallback 2: Guest Session Drop-in Pass
    const pendingGuestSessions = await prisma.guestSession.findMany({
      where: { paymentStatus: 'PENDING' },
      select: { id: true, transferContent: true, amount: true, paidAt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const matchedGuest = pendingGuestSessions.find((g) => {
      const cleanTransfer = (g.transferContent || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      return Boolean(cleanTransfer && normalizedContent.includes(cleanTransfer));
    });

    if (matchedGuest) {
      if (!Number.isFinite(amount) || amount < matchedGuest.amount) {
        return { statusCode: 200, body: { success: false, message: 'Insufficient payment amount for Guest Session' } };
      }
      const parsedTxDate = transactionDate ? new Date(transactionDate) : new Date();
      const confirmedAt = Number.isNaN(parsedTxDate.getTime()) ? new Date() : parsedTxDate;
      await prisma.guestSession.update({
        where: { id: matchedGuest.id },
        data: { paymentStatus: 'PAID', paidAt: matchedGuest.paidAt ?? confirmedAt },
      });
      return { statusCode: 200, body: { success: true, message: 'Guest session payment processed automatically via webhook' } };
    }

    // Fallback 3: Tournament Team Entry Fee (HOSTED)
    const pendingTourneyTeams = await prisma.tournamentTeam.findMany({
      where: { paymentStatus: 'PENDING', transferContent: { not: null } },
      select: {
        id: true,
        transferContent: true,
        entryFeeAmount: true,
        paidAt: true,
        customerConfirmedAt: true,
        tournament: { select: { mode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const matchedTeam = pendingTourneyTeams.find((tm) => {
      const cleanTransfer = (tm.transferContent || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      return Boolean(cleanTransfer && normalizedContent.includes(cleanTransfer));
    });

    if (matchedTeam && matchedTeam.tournament?.mode === 'HOSTED') {
      const dueAmount = Number(matchedTeam.entryFeeAmount) || 0;
      if (!Number.isFinite(amount) || amount < dueAmount) {
        return {
          statusCode: 200,
          body: { success: false, message: 'Insufficient payment amount for Tournament team registration' },
        };
      }
      const parsedTxDate = transactionDate ? new Date(transactionDate) : new Date();
      const confirmedAt = Number.isNaN(parsedTxDate.getTime()) ? new Date() : parsedTxDate;
      await prisma.tournamentTeam.update({
        where: { id: matchedTeam.id },
        data: {
          paymentStatus: 'PAID',
          paidAt: matchedTeam.paidAt ?? confirmedAt,
          customerConfirmedAt: matchedTeam.customerConfirmedAt ?? confirmedAt,
        },
      });
      invalidateCache('tournaments');
      return {
        statusCode: 200,
        body: { success: true, message: 'Tournament team entry fee processed automatically via webhook' },
      };
    }

    return { statusCode: 200, body: { success: true, message: 'Transaction ignored' } };
  }

  if (booking.paymentStatus === 'PAID') {
    return { statusCode: 200, body: { success: true, message: 'Booking already paid, transaction ignored' } };
  }

  if (!Number.isFinite(amount) || amount < booking.totalPrice) {
    return { statusCode: 200, body: { success: false, message: 'Insufficient payment amount' } };
  }

  const parsedTxDate = transactionDate ? new Date(transactionDate) : new Date();
  const confirmedAt = Number.isNaN(parsedTxDate.getTime()) ? new Date() : parsedTxDate;

  const updatedBooking = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      paymentStatus: 'PAID',
      holdExpiresAt: null,
      customerConfirmedAt: booking.customerConfirmedAt ?? confirmedAt,
    },
  });
  invalidateCache('bookings');

  sendBookingConfirmationEmail(
    { ...updatedBooking, timeSlot: `${updatedBooking.startTime} - ${updatedBooking.endTime}` },
    booking.court
  ).catch((mailErr: any) => {
    console.error('[Webhook Mailer Fire-and-Forget Error]:', mailErr?.message || mailErr);
  });

  sendAdminNotification({
    type: 'BOOK_COURT',
    title: `Đặt Sân (Auto PAID Webhook): ${booking.court?.name || 'Sân bóng chuyền DVA'} (${updatedBooking.subCourt || 'Sân A'})`,
    code: updatedBooking.bookingCode || updatedBooking.id,
    customerName: updatedBooking.customerName,
    phone: updatedBooking.customerPhone,
    email: updatedBooking.customerEmail || undefined,
    amount: updatedBooking.totalPrice,
    transferContent: updatedBooking.transferContent || undefined,
    details: [
      {
        label: 'Sân đặt',
        value: `${booking.court?.name || 'Sân bóng chuyền DVA'}${updatedBooking.subCourt ? ` - ${updatedBooking.subCourt}` : ''}`,
      },
      { label: 'Ngày chơi', value: updatedBooking.bookingDate },
      { label: 'Khung giờ', value: `${updatedBooking.startTime} - ${updatedBooking.endTime}` },
      { label: 'Trạng thái', value: 'PAID (Tự động đối soát qua Webhook ngân hàng)' },
      { label: 'Ghi chú', value: updatedBooking.notes || 'Không có' },
    ],
  }).catch((err: any) => {
    console.error('[Admin Alert Error - Webhook Auto PAID]:', err?.message || err);
  });

  return { statusCode: 200, body: { success: true, message: 'Payment processed and email queued' } };
}
