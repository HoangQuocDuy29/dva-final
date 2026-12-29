import { normalizePracticeName } from './practiceKey';

export type TrainingPackageType = 'FULL_TEAM_SCRIMMAGE' | 'OPEN_SCRIMMAGE' | 'PRIVATE_COACHING' | 'GROUP_TRAINING';
export type TrainingPackageCode = 'SCRIM' | 'YOUTH' | 'JUNIOR' | 'SENIOR' | 'SKILL';
export interface TeamRosterMember { fullName: string; position: string; }
export interface CourseLike { id?: string | null; title?: string | null; level?: string | null; tag?: string | null; priceUnit?: string | null; schedule?: string | null; }
export interface PackageSpecificField { key: string; label: string; receiptLabel: string; value: string; fullWidth?: boolean; accent?: 'sky' | 'amber' | 'white'; }

export interface TrainingRefundInfo {
  status: 'ELIGIBLE' | 'REQUESTED' | 'COMPLETED';
  bankCode?: string; bankName?: string; accountNumber?: string; accountHolder?: string;
  requestedAt?: string; completedAt?: string;
}

export interface TrainingPackageDetails {
  packageType: TrainingPackageType;
  registrationCode?: string;
  transferContent?: string;
  amount?: number;
  teamName?: string;
  roster?: TeamRosterMember[];
  primaryPosition?: string;
  secondaryPosition?: string;
  heightCm?: number; weightKg?: number;
  spikeReachCm?: number; blockReachCm?: number;
  heightExperience?: string;
  learnerCount?: string;
  targetSkill?: string;
  orientationPosition?: string;
  physicalNotes?: string;
  refund?: TrainingRefundInfo;
}

export const VIETQR_BANK_OPTIONS = [
  ['MB', 'MB Bank (Quân Đội)'], ['VCB', 'Vietcombank'], ['TCB', 'Techcombank'], ['ACB', 'ACB'], ['BIDV', 'BIDV'],
  ['ICB', 'VietinBank (CTG)'], ['VPB', 'VPBank'], ['TPB', 'TPBank'], ['VIB', 'VIB'], ['MSB', 'MSB'],
  ['SHB', 'SHB'], ['OCB', 'OCB'], ['HDB', 'HDBank'], ['SCB', 'Sacombank / SCB'], ['VBA', 'Agribank (AGR)'],
] as const;

export const buildRefundVietQrUrl = (bankCode: string, accountNumber: string, amount: number, registrationCode: string, accountHolder: string): string =>
  `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNumber.replace(/\s+/g, ''))}-compact2.png?amount=${Math.max(0, Math.round(amount))}&addInfo=${encodeURIComponent(`DVA HOAN TIEN ${registrationCode}`)}&accountName=${encodeURIComponent(accountHolder)}`;

export const SCRIMMAGE_POSITION_OPTIONS = [
  { value: 'OH', label: 'Outside Hitter (OH)' },
  { value: 'OP', label: 'Opposite Spiker (OP)' },
  { value: 'MB', label: 'Middle Blocker (MB)' },
  { value: 'S', label: 'Setter (S)' },
  { value: 'L', label: 'Libero (L)' },
  { value: 'Tự do', label: 'Tự do (All-round)' },
] as const;

export const PRIVATE_COACHING_SKILLS = [
  'Đệm bước 1 & Phòng thủ (Serve Receive & Digging)',
  'Chuyền hai & Phối hợp 5-1 (Setting & Tempo)',
  'Đà đập & Kỹ thuật tay (Spike Approach & Arm Swing)',
  'Phát bóng bay / Nhảy phát bóng (Jump Float & Topspin Serve)',
  'Chắn bóng & Di chuyển chiến thuật (Blocking & Footwork)',
  'Cơ bản toàn diện từ đầu (Foundational Fundamentals)',
] as const;

export const PRIVATE_LEARNER_COUNT_OPTIONS = ['1 người (1-on-1)', 'Nhóm 2–4 người'] as const;

export const DANG_KY_KHOA_HOC_HEADERS = [
  'Thời gian đăng ký', 'Mã đơn (Registration Code)', 'Loại gói / Tên gói', 'Họ tên / Đội trưởng',
  'SĐT / Zalo', 'Email', 'Trình độ (Squad Level)', 'Lịch tập / Khung giờ', 'Học phí / Phí sân',
  'Mã chuyển khoản', 'Tên Team', 'Số lượng & Danh sách thành viên + Vị trí',
  'Vị trí chơi (Chính / Phụ)', 'Kỹ năng mục tiêu / Hình thức kèm',
  'Chiều cao / Lưu ý chấn thương', 'Ghi chú thêm', 'Trạng thái',
] as const;

const PACKAGE_LABELS: Record<TrainingPackageType, string> = {
  FULL_TEAM_SCRIMMAGE: 'Full Team Scrimmage',
  OPEN_SCRIMMAGE: 'Open / Individual Scrimmage',
  PRIVATE_COACHING: 'Private Coaching',
  GROUP_TRAINING: 'Group Training',
};
const VALID_PACKAGE_TYPES = new Set<string>(Object.keys(PACKAGE_LABELS));

export function resolveTrainingPackageType(course?: CourseLike | null): TrainingPackageType {
  if (!course) return 'OPEN_SCRIMMAGE';
  const s = normalizePracticeName(`${course.id || ''} ${course.title || ''} ${course.level || ''} ${course.tag || ''} ${course.priceUnit || ''}`);
  if (/team-scrimmage|full-team|full team|nguyen doi|squad package|team package|\/ team/.test(s)) return 'FULL_TEAM_SCRIMMAGE';
  if (/1on1|1-on-1|1-1|private|kem|masterclass/.test(s)) return 'PRIVATE_COACHING';
  if (/scrimmage|matchplay|drop-in|dropin|position specialist|vip progression/.test(s)) return 'OPEN_SCRIMMAGE';
  return 'GROUP_TRAINING';
}

export const isScrimmagePackageType = (type: TrainingPackageType): boolean =>
  type === 'FULL_TEAM_SCRIMMAGE' || type === 'OPEN_SCRIMMAGE';

export const isSeniorOpenScrimmageCourse = (course?: CourseLike | null): boolean =>
  resolveTrainingPackageType(course) === 'OPEN_SCRIMMAGE' &&
  /senior|advanced/i.test(`${course?.title || ''} ${course?.level || ''} ${course?.tag || ''}`);

export const isYouthOpenScrimmageCourse = (course?: CourseLike | null): boolean =>
  resolveTrainingPackageType(course) === 'OPEN_SCRIMMAGE' &&
  !isSeniorOpenScrimmageCourse(course) &&
  /\b(youth|beginner)\b/i.test(normalizePracticeName(`${course?.title || ''} ${course?.level || ''} ${course?.tag || ''}`));

export const isJuniorOpenScrimmageCourse = (course?: CourseLike | null): boolean =>
  resolveTrainingPackageType(course) === 'OPEN_SCRIMMAGE' &&
  !isSeniorOpenScrimmageCourse(course) &&
  !isYouthOpenScrimmageCourse(course) &&
  /junior|intermediate|co ban/i.test(normalizePracticeName(`${course?.title || ''} ${course?.level || ''} ${course?.tag || ''}`));

const DAY_LABELS = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'] as const;
const VI_THU_DAY: Record<string, number> = { '2': 1, hai: 1, '3': 2, ba: 2, '4': 3, tu: 3, '5': 4, nam: 4, '6': 5, sau: 5, '7': 6, bay: 6 };
const EN_DAY_RULES: ReadonlyArray<[RegExp, number]> = [
  [/\b(sun|sunday)\b/, 0], [/\b(mon|monday)\b/, 1], [/\b(tue|tues|tuesday)\b/, 2], [/\b(wed|wednesday)\b/, 3],
  [/\b(thurs?|thursday)\b/, 4], [/\b(fri|friday)\b/, 5], [/\b(sat|saturday)\b/, 6],
];

/** Chuẩn hóa thứ trong tuần (0 = CN … 6 = T7). Ưu tiên tiếng Việt ("Thứ Bảy", "thu bay", "T7", "CN") trước,
 * chỉ nhận "thu" = Thursday khi chuỗi gốc không chứa chữ "thứ" có dấu → tránh "Thứ Bảy" bị hiểu nhầm thành Thứ 5. */
export function resolveWeekdayIndex(raw?: string | null): number | undefined {
  const text = String(raw || '');
  const norm = normalizePracticeName(text);
  if (!norm) return undefined;
  const vi = norm.match(/\bthu\s*(2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)\b/);
  if (vi) return VI_THU_DAY[vi[1]];
  if (/\b(chu nhat|cn)\b/.test(norm)) return 0;
  const short = norm.match(/\bt([2-7])\b/);
  if (short) return Number(short[1]) - 1;
  const en = EN_DAY_RULES.find(([re]) => re.test(norm))?.[1];
  if (en !== undefined) return en;
  return /\bthu\b/.test(norm) && !/th[ứư]/i.test(text) ? 4 : undefined;
}

export function parseScheduleString(rawSchedule?: string | null): string[] {
  const out: string[] = [];
  const normalizedClauses = String(rawSchedule || '')
    .replace(/\)\s*(?:&|,|\bvà\b|\band\b)\s*/gi, ') • ')
    .split(/\r?\n|\s*[•;|]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of normalizedClauses) {
    const m = part.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
    if (m) {
      const hasViPrefix = /\b(thu|t[2-7])\b/.test(normalizePracticeName(m[1]));
      const dayTokens = m[1]
        .replace(/\b(evenings?|afternoons?|mornings?|nights?)\b/gi, ' ')
        .split(/\s*(?:[-–—,·/&+]|\bvà\b|\band\b)\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      const days = dayTokens.map((tok) => {
        const norm = normalizePracticeName(tok);
        const ruleMatch = resolveWeekdayIndex(tok);
        if (ruleMatch !== undefined) return ruleMatch;
        if (hasViPrefix && /^[2-8]$/.test(norm)) return norm === '8' ? 0 : Number(norm) - 1;
        return undefined;
      });
      if (days.length >= 1 && days.every((d): d is number => d !== undefined)) {
        const cleanTime = m[2]
          .replace(/(\d{1,2})h(\d{2})\b/gi, '$1:$2')
          .replace(/(\d{1,2})h\b/gi, '$1:00')
          .replace(/\s*[-–—]\s*/g, ' - ')
          .trim();
        days.forEach((d) => out.push(`${DAY_LABELS[d]} (${cleanTime})`));
        continue;
      }
    }
    out.push(part);
  }
  return Array.from(new Set(out));
}

export function parseCourseSchedules(course?: CourseLike | null): string[] {
  const unique = parseScheduleString(course?.schedule);
  if (unique.length) return unique;
  if (isSeniorOpenScrimmageCourse(course)) return ['Thứ 2 (19:00 - 21:30)', 'Thứ 4 (19:00 - 21:30)', 'Thứ 7 (19:00 - 21:30)'];
  if (isJuniorOpenScrimmageCourse(course)) return ['Thứ 6 (19:00 - 21:30)', 'Chủ Nhật (14:30 - 17:00)'];
  if (isYouthOpenScrimmageCourse(course)) return ['Chủ Nhật (17:00 - 19:00)'];
  return [];
}

export type ScrimmageTargetLevel = 'YOUTH' | 'JUNIOR' | 'SENIOR';
export interface ClubScheduleSlotLike {
  id?: string;
  sessionDayVi?: string | null;
  sessionDayEn?: string | null;
  targetLevel: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const DEFAULT_SCRIMMAGE_SLOTS_BY_LEVEL: Record<ScrimmageTargetLevel, readonly string[]> = {
  SENIOR: ['Thứ 2 (19:00 - 21:30)', 'Thứ 4 (19:00 - 21:30)', 'Thứ 7 (19:00 - 21:30)'],
  JUNIOR: ['Thứ 6 (19:00 - 21:30)', 'Chủ Nhật (14:00 - 16:30)'],
  YOUTH: ['Chủ Nhật (17:00 - 19:00)'],
};

export function mapTeamLevelToTargetLevel(level?: string | null): ScrimmageTargetLevel {
  const norm = String(level || '').trim().toUpperCase();
  if (/YOUTH|BEGINNER/.test(norm)) return 'YOUTH';
  if (/SENIOR|ADVANCED/.test(norm)) return 'SENIOR';
  return 'JUNIOR';
}

export function getScrimmageSchedulesForLevel(
  level: string | null | undefined,
  clubSlots?: ReadonlyArray<ClubScheduleSlotLike> | null,
  allCourses?: ReadonlyArray<CourseLike> | null,
  currentCourse?: CourseLike | null
): string[] {
  const target = mapTeamLevelToTargetLevel(level);

  const exactClub = (clubSlots || []).filter(
    (s) => s.isActive !== false && String(s.targetLevel || '').toUpperCase() === target
  );
  const clubParsed = Array.from(
    new Set(exactClub.flatMap((s) => parseScheduleString(s.sessionDayVi?.trim() || s.sessionDayEn?.trim() || '')))
  );
  // Weekly Arena Schedule (Prisma ClubScheduleSlot) là nguồn chuẩn duy nhất khi đã tải được dữ liệu live
  const isLiveClub = exactClub.some((s) => !String(s.id || '').startsWith('fallback-'));
  if (isLiveClub && clubParsed.length > 0) return clubParsed;

  const matchesSingleCourse = (c?: CourseLike | null): boolean =>
    target === 'SENIOR'
      ? isSeniorOpenScrimmageCourse(c)
      : target === 'JUNIOR'
        ? isJuniorOpenScrimmageCourse(c)
        : isYouthOpenScrimmageCourse(c);

  const isLockedCurrent = matchesSingleCourse(currentCourse);
  const dedicatedCourse =
    (isLockedCurrent ? currentCourse : null) || (allCourses || []).find((c) => matchesSingleCourse(c));
  const courseParsed = dedicatedCourse?.schedule ? parseScheduleString(dedicatedCourse.schedule) : [];

  if (courseParsed.length > 0) return courseParsed;
  if (clubParsed.length > 0) return clubParsed;
  return [...DEFAULT_SCRIMMAGE_SLOTS_BY_LEVEL[target]];
}

export const formatCourseSchedules = (slots: string[]): string =>
  Array.from(new Set(slots.map((s) => s.trim()).filter(Boolean))).join(' • ');

export function formatCourseScheduleSummary(schedule?: string | null): string | null {
  const slots = parseCourseSchedules({ schedule });
  const days = Array.from(new Set(slots.map((s) => s.replace(/\s*\([^)]*\)\s*$/, '').trim()).filter(Boolean)));
  return slots.some((s) => /\(/.test(s)) ? `Lịch đấu: ${days.join(' • ')}` : null;
}

export type FullTeamLevel = 'Senior' | 'Junior';
export const FULL_TEAM_LEVEL_CONFIG: Record<FullTeamLevel, { label: string; weekdays: readonly number[]; fallback: readonly string[]; notice: string }> = {
  Senior: { label: 'Senior (Trình độ Khá – Tốt)', weekdays: [1, 3, 6], fallback: ['Thứ 2 (19:00 - 21:30)', 'Thứ 4 (19:00 - 21:30)', 'Thứ 7 (19:00 - 21:30)'], notice: 'Dành cho các đội có trình độ khá – tốt, nhịp độ trận đấu cao. Toàn đội cần nắm vững luật xoay cầu 5-1, kỹ năng cá nhân đạt từ 7/10 trở lên và tối thiểu bắt bước 1 ổn định để đảm bảo chất lượng chuyên môn đồng đều cho cả sân.' },
  Junior: { label: 'Junior (Cơ bản – Trung bình khá)', weekdays: [5, 0], fallback: ['Thứ 6 (19:00 - 21:30)', 'Chủ Nhật (14:00 - 16:30)'], notice: 'Dành cho các đội phong trào cơ bản – trung bình khá. Toàn đội cần nắm rõ luật thi đấu cơ bản, biết di chuyển theo vị trí trên sân và giữ bóng qua lưới ổn định để cuộc giao lưu diễn ra hào hứng, đồng đều cho cả hai đội.' },
};

export function getFullTeamSchedulesByLevel(course: CourseLike | null | undefined, level: FullTeamLevel): string[] {
  const cfg = FULL_TEAM_LEVEL_CONFIG[level];
  const matched = parseCourseSchedules(course).filter((s) => cfg.weekdays.includes(resolveWeekdayIndex(s) ?? -1));
  return matched.length ? matched : [...cfg.fallback];
}

export function formatFullTeamLevelLine(slots: string[]): string {
  const rows = slots.map((s) => { const m = s.match(/^(.+?)\s*\(([^)]+)\)\s*$/); return m ? { d: m[1].trim(), t: m[2].replace(/\s*[-–—]\s*/g, ' – ').trim() } : { d: s.trim(), t: '' }; });
  const times = Array.from(new Set(rows.map((r) => r.t).filter(Boolean)));
  return times.length === 1 && rows.every((r) => r.t === times[0]) ? `${rows.map((r) => r.d).join(' • ')} (${times[0]})` : rows.map((r) => (r.t ? `${r.d} (${r.t})` : r.d)).join(' • ');
}

export interface DatedScheduleOption { value: string; label: string; isoDate?: string; sortMs: number; }

export function resolveDatedScheduleOptions(rawSchedules: readonly string[], now = new Date(), cutoffMinutes = 30): DatedScheduleOption[] {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const [vnY, vnM, vnD, vnDay] = [vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), vn.getUTCDay()];
  const vnMins = vn.getUTCHours() * 60 + vn.getUTCMinutes();
  return rawSchedules
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((slot, idx) => {
      const wd = resolveWeekdayIndex(slot);
      if (wd === undefined) return { value: slot, label: slot, sortMs: Number.MAX_SAFE_INTEGER - 1000 + idx };
      const tm = slot.match(/\b(\d{1,2}):(\d{2})\b/);
      const startMins = tm ? Number(tm[1]) * 60 + Number(tm[2]) : 19 * 60;
      let delta = (wd - vnDay + 7) % 7;
      if (delta === 0 && vnMins >= startMins - cutoffMinutes) delta = 7;
      const dt = new Date(Date.UTC(vnY, vnM, vnD + delta));
      const dd = String(dt.getUTCDate()).padStart(2, '0'), mm = String(dt.getUTCMonth() + 1).padStart(2, '0'), yyyy = dt.getUTCFullYear();
      const timeRange = slot.match(/\(([^)]+)\)/)?.[1]?.replace(/\s*[–—]\s*/g, ' - ').trim();
      const suffix = timeRange ? ` (${timeRange})` : '';
      return { value: `${DAY_LABELS[wd]}, ${dd}/${mm}/${yyyy}${suffix}`, label: `${DAY_LABELS[wd]}, ${dd}/${mm}${suffix}`, isoDate: `${yyyy}-${mm}-${dd}`, sortMs: dt.getTime() + startMins * 60_000 };
    })
    .sort((a, b) => a.sortMs - b.sortMs);
}

export function suggestUpcomingSessionDate(preferredTimeSlot?: string, now = new Date()): string {
  const s = String(preferredTimeSlot || '').trim();
  const iso = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const dmy = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (dmy) {
    const d = Number(dmy[1]), m = Number(dmy[2]);
    let y = dmy[3] ? Number(dmy[3]) : vn.getUTCFullYear();
    if (!dmy[3] && Date.UTC(y, m - 1, d) < Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 86_400_000) y += 1;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  const dated = s ? resolveDatedScheduleOptions([s], now)[0]?.isoDate : undefined;
  return dated || `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, '0')}-${String(vn.getUTCDate()).padStart(2, '0')}`;
}

export const extractSessionTimeSlot = (preferredTimeSlot?: string): string =>
  (preferredTimeSlot || '').match(/\b(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})\b/)?.[1].replace(/\s*-\s*/, ' - ') || '19:00 - 21:30';

export const getPackageTypeLabel = (type: TrainingPackageType): string => PACKAGE_LABELS[type];

export function resolveTrainingPackageCode(course?: CourseLike | null, squadLevel?: string | null): TrainingPackageCode {
  const pkgType = resolveTrainingPackageType(course);
  if (isScrimmagePackageType(pkgType)) return 'SCRIM';
  if (pkgType === 'PRIVATE_COACHING') return 'SKILL';
  const lvl = String(squadLevel || course?.level || '').toUpperCase();
  if (/YOUTH|BEGINNER/.test(lvl)) return 'YOUTH';
  if (/SENIOR|ADVANCED/.test(lvl)) return 'SENIOR';
  if (/JUNIOR|INTERMEDIATE/.test(lvl)) return 'JUNIOR';
  return 'SKILL';
}

export const formatTrainingTransferContent = (packageCode: string, rawPhone: string): string =>
  `DVA ${(packageCode || 'SCRIM').trim().toUpperCase()} ${(rawPhone || '').replace(/\D/g, '')}`.trim();

const POSITION_RULES: ReadonlyArray<[RegExp, string]> = [
  [/^(oh)$|outside|chu cong/, 'OH'],
  [/^(op|opp)$|opposite|doi chuyen/, 'OP'],
  [/^(mb)$|middle|phu cong/, 'MB'],
  [/^(s)$|setter|chuyen hai|chuyen 2/, 'S'],
  [/^(l|lib)$|libero/, 'L'],
  [/tu do|all ?round|flex/, 'Tự do'],
];

const normalizePositionToken = (raw: string): string | null => {
  const t = normalizePracticeName(raw).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? (POSITION_RULES.find(([re]) => re.test(t))?.[1] ?? null) : null;
};

const ROSTER_SPLITTERS: readonly RegExp[] = [
  /^(.*?)\s*[([]([^()[\]]+)[)\]]\s*$/,
  /^(.*?)\s*[-–—/|,:;]\s*([^-–—/|,:;]+)$/,
  /^(.+?)\s+(\S+)$/,
];

export function parseZaloRosterText(raw: string, maxMembers = 10): TeamRosterMember[] {
  const parsed: TeamRosterMember[] = [];
  for (const rawLine of String(raw || '').split(/\r?\n/)) {
    if (parsed.length >= maxMembers) break;
    const line = rawLine.trim();
    if (!line || /^(danh s[aá]ch|team|roster|lineup)\b.*[:：]?\s*$/i.test(line)) continue;
    const cleaned = line.replace(/^\s*(?:\d+\s*[.):\-–—]|\(?\d+\)|[-•*+])\s*/, '').trim();
    if (cleaned.length < 2) continue;
    let fullName = cleaned;
    let position = 'Tự do';
    for (let i = 0; i < ROSTER_SPLITTERS.length; i++) {
      const m = cleaned.match(ROSTER_SPLITTERS[i]);
      const pos = m ? normalizePositionToken(m[2]) : null;
      if (m && pos && (i < 2 || pos !== 'Tự do')) { fullName = m[1].trim(); position = pos; break; }
    }
    if (fullName) parsed.push({ fullName, position });
  }
  return parsed;
}

export function formatRosterForSheet(roster?: TeamRosterMember[]): string {
  const valid = (roster || []).filter((m) => m?.fullName?.trim());
  return valid.length
    ? `${valid.length} thành viên: ${valid.map((m, i) => `${i + 1}. ${m.fullName.trim()} (${(m.position || 'Tự do').trim()})`).join(' | ')}`
    : '';
}

export function formatRosterForZaloCopy(p: {
  teamName?: string; captainName?: string; phone?: string; courseTitle?: string;
  level?: string; preferredTimeSlot?: string; roster?: TeamRosterMember[]; notes?: string;
}): string {
  const valid = (p.roster || []).filter((m) => m?.fullName?.trim());
  return [
    `🏐 DANH SÁCH ĐỘI SCRIMMAGE — ${p.teamName?.trim() || p.captainName || 'DVA Team'}`,
    p.courseTitle && `• Gói: ${p.courseTitle}`,
    p.level && `• Trình độ: ${p.level}`,
    p.preferredTimeSlot && `• Khung giờ: ${p.preferredTimeSlot}`,
    p.captainName && `• Đội trưởng: ${p.captainName}${p.phone ? ` (${p.phone})` : ''}`,
    valid.length > 0 && `\n📋 Danh sách thành viên (${valid.length} người):\n${valid.map((m, i) => `${i + 1}. ${m.fullName.trim()} — ${m.position || 'Tự do'}`).join('\n')}`,
    p.notes?.trim() && `\n📝 Ghi chú: ${p.notes.trim()}`,
  ].filter(Boolean).join('\n');
}

export function getPackageSpecificFields(d?: TrainingPackageDetails | null): PackageSpecificField[] {
  if (!d) return [];
  const out: PackageSpecificField[] = [];
  if (d.packageType === 'OPEN_SCRIMMAGE') {
    const pos = [d.primaryPosition, d.secondaryPosition].filter(Boolean).join(' / ');
    if (pos) out.push({ key: 'pos', label: 'Vị trí sở trường / dự phòng', receiptLabel: 'Playing Position', value: pos, accent: 'sky' });
    const body = [d.heightCm && `${d.heightCm} cm`, d.weightKg && `${d.weightKg} kg`].filter(Boolean).join(' · ');
    if (body) out.push({ key: 'body', label: 'Chiều cao / Cân nặng', receiptLabel: 'Height & Weight', value: body, accent: 'amber' });
    const reach = [d.spikeReachCm && `Bật đà ${d.spikeReachCm} cm`, d.blockReachCm && `Bật chắn ${d.blockReachCm} cm`].filter(Boolean).join(' · ');
    if (reach) out.push({ key: 'reach', label: 'Sức bật đà / Bật chắn', receiptLabel: 'Spike / Block Reach', value: reach, fullWidth: true });
    if (d.heightExperience) out.push({ key: 'exp', label: 'Kinh nghiệm thi đấu / Kỹ năng', receiptLabel: 'Experience & Skills', value: d.heightExperience, fullWidth: true });
  } else if (d.packageType === 'PRIVATE_COACHING') {
    if (d.learnerCount) out.push({ key: 'cnt', label: 'Số lượng người học cùng', receiptLabel: 'Group Size', value: d.learnerCount, accent: 'amber' });
    if (d.targetSkill) out.push({ key: 'skill', label: 'Kỹ năng trọng tâm muốn cải thiện', receiptLabel: 'Coaching Focus', value: d.targetSkill, fullWidth: true });
  } else if (d.packageType === 'GROUP_TRAINING') {
    if (d.orientationPosition) out.push({ key: 'orient', label: 'Vị trí định hướng', receiptLabel: 'Target Position', value: d.orientationPosition, accent: 'sky' });
    if (d.physicalNotes) out.push({ key: 'phys', label: 'Chiều cao / Thể trạng / Lưu ý', receiptLabel: 'Physical Notes', value: d.physicalNotes, fullWidth: true });
  }
  return out;
}

export function sanitizePackageDetails(raw: unknown): TrainingPackageDetails | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
  const num = (v: unknown, min: number, max: number) =>
    v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? Math.round(Number(v)) : undefined;
  const roster = Array.isArray(o.roster)
    ? o.roster.slice(0, 12)
        .map((r) => (r && typeof r === 'object' ? { fullName: str((r as Record<string, unknown>).fullName, 100) || '', position: str((r as Record<string, unknown>).position, 40) || 'Tự do' } : null))
        .filter((x): x is TeamRosterMember => Boolean(x?.fullName))
    : [];
  const rawRefund = o.refund && typeof o.refund === 'object' && !Array.isArray(o.refund) ? (o.refund as Record<string, unknown>) : null;
  const refundStatus = rawRefund && ['ELIGIBLE', 'REQUESTED', 'COMPLETED'].includes(String(rawRefund.status)) ? (rawRefund.status as TrainingRefundInfo['status']) : undefined;
  return {
    packageType: VALID_PACKAGE_TYPES.has(String(o.packageType)) ? (o.packageType as TrainingPackageType) : 'OPEN_SCRIMMAGE',
    registrationCode: str(o.registrationCode, 80),
    transferContent: str(o.transferContent, 160),
    amount: typeof o.amount === 'number' && Number.isFinite(o.amount) ? Math.max(0, Math.round(o.amount)) : undefined,
    teamName: str(o.teamName, 120),
    roster: roster.length ? roster : undefined,
    primaryPosition: str(o.primaryPosition, 80),
    secondaryPosition: str(o.secondaryPosition, 80),
    heightCm: num(o.heightCm, 100, 250),
    weightKg: num(o.weightKg, 25, 200),
    spikeReachCm: num(o.spikeReachCm, 20, 420),
    blockReachCm: num(o.blockReachCm, 20, 400),
    heightExperience: str(o.heightExperience, 300),
    learnerCount: str(o.learnerCount, 80),
    targetSkill: str(o.targetSkill, 200),
    orientationPosition: str(o.orientationPosition, 80),
    physicalNotes: str(o.physicalNotes, 400),
    refund: refundStatus ? { status: refundStatus, bankCode: str(rawRefund?.bankCode, 20), bankName: str(rawRefund?.bankName, 120), accountNumber: str(rawRefund?.accountNumber, 30), accountHolder: str(rawRefund?.accountHolder, 120), requestedAt: str(rawRefund?.requestedAt, 40), completedAt: str(rawRefund?.completedAt, 40) } : undefined,
  };
}

export function buildDangKyKhoaHocSheetRow(p: {
  timestamp?: string; registrationCode: string; packageName: string; fullName: string;
  phone: string; email?: string; level: string; preferredTime: string; amount: number;
  transferContent: string; details?: TrainingPackageDetails | null; notes?: string; status: string;
}): Record<string, string | number> {
  const d = p.details;
  const t = d?.packageType;
  return {
    'Thời gian đăng ký': p.timestamp || new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    'Mã đơn (Registration Code)': p.registrationCode,
    'Loại gói / Tên gói': t ? `[${getPackageTypeLabel(t)}] ${p.packageName}` : p.packageName,
    'Họ tên / Đội trưởng': p.fullName,
    'SĐT / Zalo': p.phone,
    Email: p.email || '',
    'Trình độ (Squad Level)': p.level,
    'Lịch tập / Khung giờ': p.preferredTime,
    'Học phí / Phí sân': Number(p.amount) || 0,
    'Mã chuyển khoản': p.transferContent,
    'Tên Team': t === 'FULL_TEAM_SCRIMMAGE' ? d?.teamName || '' : '',
    'Số lượng & Danh sách thành viên + Vị trí': t === 'FULL_TEAM_SCRIMMAGE' ? formatRosterForSheet(d?.roster) : '',
    'Vị trí chơi (Chính / Phụ)':
      t === 'OPEN_SCRIMMAGE' ? [d?.primaryPosition, d?.secondaryPosition].filter(Boolean).join(' / ')
        : t === 'GROUP_TRAINING' ? d?.orientationPosition || '' : '',
    'Kỹ năng mục tiêu / Hình thức kèm': t === 'PRIVATE_COACHING' ? [d?.targetSkill, d?.learnerCount].filter(Boolean).join(' · ') : '',
    'Chiều cao / Lưu ý chấn thương':
      t === 'OPEN_SCRIMMAGE'
        ? [d?.heightCm && `Cao ${d.heightCm}cm`, d?.weightKg && `Nặng ${d.weightKg}kg`, d?.spikeReachCm && `Bật đà ${d.spikeReachCm}cm`, d?.blockReachCm && `Bật chắn ${d.blockReachCm}cm`, d?.heightExperience].filter(Boolean).join(' · ')
        : t === 'GROUP_TRAINING' ? d?.physicalNotes || '' : '',
    'Ghi chú thêm': p.notes || '',
    'Trạng thái': p.status,
  };
}
