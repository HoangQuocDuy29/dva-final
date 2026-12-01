import { prisma } from '../../config/prisma';
import { getOrSetCache, invalidateCache } from '../../utils/cache';
import { HttpError } from '../../utils/validation';

const PUBLIC_TTL_MS = 60 * 1000;
const CACHE_SCOPE = 'club-schedules';

export const DEFAULT_CLUB_SCHEDULE_SEED = [
  {
    sessionDayEn: 'Mon · Wed · Sat (19:00 – 21:30)',
    sessionDayVi: 'Thứ 2 · Thứ 4 · Thứ 7 (19:00 – 21:30)',
    activityEn: 'Senior Squad – Play',
    activityVi: 'Đội Senior – Đấu tập',
    targetLevel: 'SENIOR',
    courtAllocationEn: 'BTL Thong Tin Court · Court A',
    courtAllocationVi: 'Sân BTL Thông Tin · Sân A',
    sortOrder: 0,
    isActive: true,
  },
  {
    sessionDayEn: 'Friday Evening (19:00 – 21:30)',
    sessionDayVi: 'Tối Thứ 6 (19:00 – 21:30)',
    activityEn: 'Junior Squad – Play',
    activityVi: 'Đội Junior – Đấu tập',
    targetLevel: 'JUNIOR',
    courtAllocationEn: 'BTL Thong Tin Court · Court A',
    courtAllocationVi: 'Sân BTL Thông Tin · Sân A',
    sortOrder: 1,
    isActive: true,
  },
  {
    sessionDayEn: 'Sunday Afternoon (14:00 – 16:30)',
    sessionDayVi: 'Chiều Chủ Nhật (14:00 – 16:30)',
    activityEn: 'Junior Squad – Matchplay',
    activityVi: 'Đội Junior – Đấu tập & Giao hữu',
    targetLevel: 'JUNIOR',
    courtAllocationEn: 'BTL Thong Tin Court · Court A & B',
    courtAllocationVi: 'Sân BTL Thông Tin · Sân A & B',
    sortOrder: 2,
    isActive: true,
  },
  {
    sessionDayEn: 'Sunday Evening (17:00 – 19:00)',
    sessionDayVi: 'Tối Chủ Nhật (17:00 – 19:00)',
    activityEn: 'Youth Squad – Training & Matchplay',
    activityVi: 'Đội Youth – Tập luyện & Đấu tập',
    targetLevel: 'YOUTH',
    courtAllocationEn: 'BTL Thong Tin Court · Court A',
    courtAllocationVi: 'Sân BTL Thông Tin · Sân A',
    sortOrder: 3,
    isActive: true,
  },
] as const;

let seedInflight: Promise<void> | null = null;

export async function ensureClubSchedulesSeeded(): Promise<void> {
  if (seedInflight) return seedInflight;
  seedInflight = (async () => {
    const count = await prisma.clubScheduleSlot.count();
    if (count === 0) {
      await prisma.clubScheduleSlot.createMany({ data: [...DEFAULT_CLUB_SCHEDULE_SEED] });
    }
  })().finally(() => {
    seedInflight = null;
  });
  return seedInflight;
}

export async function listPublicClubSchedules() {
  return getOrSetCache(`${CACHE_SCOPE}:public`, PUBLIC_TTL_MS, async () => {
    await ensureClubSchedulesSeeded();
    return prisma.clubScheduleSlot.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  });
}

export async function listAdminClubSchedules() {
  await ensureClubSchedulesSeeded();
  return prisma.clubScheduleSlot.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
}

function resolveBilingualPair(
  enRaw: unknown,
  viRaw: unknown,
  label: string
): { en: string; vi: string } {
  const en = typeof enRaw === 'string' ? enRaw.trim() : '';
  const vi = typeof viRaw === 'string' ? viRaw.trim() : '';
  const resolvedEn = en || vi;
  const resolvedVi = vi || en;
  if (!resolvedEn) {
    throw new HttpError(400, `Vui lòng nhập ${label} (tiếng Việt hoặc tiếng Anh).`);
  }
  return { en: resolvedEn, vi: resolvedVi };
}

export async function createClubScheduleSlot(data: Record<string, any>) {
  await ensureClubSchedulesSeeded();

  const sessionDay = resolveBilingualPair(data.sessionDayEn, data.sessionDayVi, 'ngày & khung giờ tập');
  const activity = resolveBilingualPair(data.activityEn, data.activityVi, 'tên hoạt động / đội tập');
  const court = resolveBilingualPair(data.courtAllocationEn, data.courtAllocationVi, 'địa điểm sân');

  const maxOrder = await prisma.clubScheduleSlot.aggregate({ _max: { sortOrder: true } });
  const nextOrder =
    data.sortOrder !== undefined ? Number(data.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1;

  const created = await prisma.clubScheduleSlot.create({
    data: {
      sessionDayEn: sessionDay.en,
      sessionDayVi: sessionDay.vi,
      activityEn: activity.en,
      activityVi: activity.vi,
      targetLevel: data.targetLevel || 'SENIOR',
      courtAllocationEn: court.en,
      courtAllocationVi: court.vi,
      sortOrder: nextOrder,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    },
  });

  invalidateCache(CACHE_SCOPE);
  return created;
}

export async function updateClubScheduleSlot(id: string, data: Record<string, any>) {
  const existing = await prisma.clubScheduleSlot.findUnique({ where: { id } });
  if (!existing) {
    throw new HttpError(404, 'Không tìm thấy khung giờ hoạt động.');
  }

  const patch: Record<string, any> = {};

  if (data.sessionDayEn !== undefined || data.sessionDayVi !== undefined) {
    const nextEn = data.sessionDayEn !== undefined ? String(data.sessionDayEn).trim() : existing.sessionDayEn;
    const nextVi = data.sessionDayVi !== undefined ? String(data.sessionDayVi).trim() : existing.sessionDayVi;
    const resolved = resolveBilingualPair(nextEn, nextVi, 'ngày & khung giờ tập');
    patch.sessionDayEn = resolved.en;
    patch.sessionDayVi = resolved.vi;
  }

  if (data.activityEn !== undefined || data.activityVi !== undefined) {
    const nextEn = data.activityEn !== undefined ? String(data.activityEn).trim() : existing.activityEn;
    const nextVi = data.activityVi !== undefined ? String(data.activityVi).trim() : existing.activityVi;
    const resolved = resolveBilingualPair(nextEn, nextVi, 'tên hoạt động / đội tập');
    patch.activityEn = resolved.en;
    patch.activityVi = resolved.vi;
  }

  if (data.courtAllocationEn !== undefined || data.courtAllocationVi !== undefined) {
    const nextEn =
      data.courtAllocationEn !== undefined ? String(data.courtAllocationEn).trim() : existing.courtAllocationEn;
    const nextVi =
      data.courtAllocationVi !== undefined ? String(data.courtAllocationVi).trim() : existing.courtAllocationVi;
    const resolved = resolveBilingualPair(nextEn, nextVi, 'địa điểm sân');
    patch.courtAllocationEn = resolved.en;
    patch.courtAllocationVi = resolved.vi;
  }

  if (data.targetLevel !== undefined) patch.targetLevel = data.targetLevel;
  if (data.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder);
  if (data.isActive !== undefined) patch.isActive = Boolean(data.isActive);

  const updated = await prisma.clubScheduleSlot.update({
    where: { id },
    data: patch,
  });

  invalidateCache(CACHE_SCOPE);
  return updated;
}

export async function deleteClubScheduleSlot(id: string) {
  const existing = await prisma.clubScheduleSlot.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new HttpError(404, 'Không tìm thấy khung giờ hoạt động.');
  }
  await prisma.clubScheduleSlot.delete({ where: { id } });
  invalidateCache(CACHE_SCOPE);
  return { success: true, id };
}
