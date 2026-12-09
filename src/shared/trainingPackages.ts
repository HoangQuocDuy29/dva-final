import { normalizePracticeName } from './practiceKey';

export type TrainingPackageType = 'FULL_TEAM_SCRIMMAGE' | 'OPEN_SCRIMMAGE' | 'PRIVATE_COACHING' | 'GROUP_TRAINING';
export type TrainingPackageCode = 'SCRIM' | 'YOUTH' | 'JUNIOR' | 'SENIOR' | 'SKILL';
export interface TeamRosterMember { fullName: string; position: string; }
export interface CourseLike { id?: string | null; title?: string | null; level?: string | null; tag?: string | null; priceUnit?: string | null; }
export interface PackageSpecificField { key: string; label: string; receiptLabel: string; value: string; fullWidth?: boolean; accent?: 'sky' | 'amber' | 'white'; }

export interface TrainingPackageDetails {
  packageType: TrainingPackageType;
  registrationCode?: string;
  transferContent?: string;
  amount?: number;
  teamName?: string;
  roster?: TeamRosterMember[];
  primaryPosition?: string;
  secondaryPosition?: string;
  heightExperience?: string;
  learnerCount?: string;
  targetSkill?: string;
  orientationPosition?: string;
  physicalNotes?: string;
}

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
    if (d.heightExperience) out.push({ key: 'exp', label: 'Chiều cao / Kinh nghiệm thi đấu', receiptLabel: 'Height & Experience', value: d.heightExperience, fullWidth: true });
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
  const roster = Array.isArray(o.roster)
    ? o.roster.slice(0, 12)
        .map((r) => (r && typeof r === 'object' ? { fullName: str((r as Record<string, unknown>).fullName, 100) || '', position: str((r as Record<string, unknown>).position, 40) || 'Tự do' } : null))
        .filter((x): x is TeamRosterMember => Boolean(x?.fullName))
    : [];
  return {
    packageType: VALID_PACKAGE_TYPES.has(String(o.packageType)) ? (o.packageType as TrainingPackageType) : 'OPEN_SCRIMMAGE',
    registrationCode: str(o.registrationCode, 80),
    transferContent: str(o.transferContent, 160),
    amount: typeof o.amount === 'number' && Number.isFinite(o.amount) ? Math.max(0, Math.round(o.amount)) : undefined,
    teamName: str(o.teamName, 120),
    roster: roster.length ? roster : undefined,
    primaryPosition: str(o.primaryPosition, 80),
    secondaryPosition: str(o.secondaryPosition, 80),
    heightExperience: str(o.heightExperience, 300),
    learnerCount: str(o.learnerCount, 80),
    targetSkill: str(o.targetSkill, 200),
    orientationPosition: str(o.orientationPosition, 80),
    physicalNotes: str(o.physicalNotes, 400),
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
    'Chiều cao / Lưu ý chấn thương': t === 'OPEN_SCRIMMAGE' ? d?.heightExperience || '' : t === 'GROUP_TRAINING' ? d?.physicalNotes || '' : '',
    'Ghi chú thêm': p.notes || '',
    'Trạng thái': p.status,
  };
}
