import type { ClubScheduleSlot, ClubScheduleTargetLevel } from '../types';

export interface ClubScheduleLevelTheme {
  value: ClubScheduleTargetLevel;
  labelEn: string;
  labelVi: string;
  badgeClass: string;
  dotClass: string;
  dayTextClass: string;
  hoverBorderClass: string;
}

export const CLUB_SCHEDULE_LEVEL_THEMES: Record<ClubScheduleTargetLevel, ClubScheduleLevelTheme> = {
  SENIOR: {
    value: 'SENIOR',
    labelEn: 'SENIOR · Competitive Squad',
    labelVi: 'SENIOR · Đội hình nâng cao',
    badgeClass:
      'bg-red-500/15 text-red-300 border border-red-500/40 shadow-[0_0_16px_rgba(239,68,68,0.18)]',
    dotClass: 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.7)]',
    dayTextClass: 'text-orange-300',
    hoverBorderClass: 'hover:border-red-500/40',
  },
  JUNIOR: {
    value: 'JUNIOR',
    labelEn: 'JUNIOR · Intermediate Squad',
    labelVi: 'JUNIOR · Đội hình trung cấp',
    badgeClass:
      'bg-sky-500/15 text-sky-300 border border-sky-500/40 shadow-[0_0_16px_rgba(14,165,233,0.18)]',
    dotClass: 'bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.7)]',
    dayTextClass: 'text-cyan-300',
    hoverBorderClass: 'hover:border-sky-500/40',
  },
  YOUTH: {
    value: 'YOUTH',
    labelEn: 'YOUTH · Development Squad',
    labelVi: 'YOUTH · Đội trẻ & cơ bản',
    badgeClass:
      'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shadow-[0_0_16px_rgba(16,185,129,0.18)]',
    dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]',
    dayTextClass: 'text-emerald-300',
    hoverBorderClass: 'hover:border-emerald-500/40',
  },
  ALL: {
    value: 'ALL',
    labelEn: 'ALL · Open to All Squads',
    labelVi: 'ALL · Mọi cấp độ CLB',
    badgeClass:
      'bg-purple-500/15 text-purple-300 border border-purple-500/40 shadow-[0_0_16px_rgba(168,85,247,0.18)]',
    dotClass: 'bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.7)]',
    dayTextClass: 'text-purple-300',
    hoverBorderClass: 'hover:border-purple-500/40',
  },
};

export const CLUB_SCHEDULE_LEVEL_OPTIONS: ClubScheduleLevelTheme[] = [
  CLUB_SCHEDULE_LEVEL_THEMES.SENIOR,
  CLUB_SCHEDULE_LEVEL_THEMES.JUNIOR,
  CLUB_SCHEDULE_LEVEL_THEMES.YOUTH,
  CLUB_SCHEDULE_LEVEL_THEMES.ALL,
];

export function getClubScheduleLevelTheme(level?: string | null): ClubScheduleLevelTheme {
  const key = String(level || 'SENIOR').toUpperCase() as ClubScheduleTargetLevel;
  return CLUB_SCHEDULE_LEVEL_THEMES[key] ?? CLUB_SCHEDULE_LEVEL_THEMES.SENIOR;
}

export const DEFAULT_CLUB_SCHEDULE_FALLBACK: ClubScheduleSlot[] = [
  {
    id: 'fallback-senior-evening',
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
    id: 'fallback-junior-friday',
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
    id: 'fallback-junior-sunday',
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
    id: 'fallback-youth-sunday',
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
];

export function splitSessionDayTime(sessionDay: string): { dayLabel: string; timeLabel: string | null } {
  const trimmed = (sessionDay || '').trim();
  const match = trimmed.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (match && match[1].trim()) {
    return { dayLabel: match[1].trim(), timeLabel: match[2].trim() };
  }
  return { dayLabel: trimmed, timeLabel: null };
}

export function getLocalizedClubScheduleSlot(slot: ClubScheduleSlot, isVi: boolean) {
  const sessionDay = isVi
    ? slot.sessionDayVi?.trim() || slot.sessionDayEn?.trim() || ''
    : slot.sessionDayEn?.trim() || slot.sessionDayVi?.trim() || '';
  const activity = isVi
    ? slot.activityVi?.trim() || slot.activityEn?.trim() || ''
    : slot.activityEn?.trim() || slot.activityVi?.trim() || '';
  const courtAllocation = isVi
    ? slot.courtAllocationVi?.trim() || slot.courtAllocationEn?.trim() || ''
    : slot.courtAllocationEn?.trim() || slot.courtAllocationVi?.trim() || '';
  return { sessionDay, activity, courtAllocation };
}
