import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, ChevronRight, ClipboardPaste, Copy, Phone, Plus, QrCode, Trash2, Users, X } from 'lucide-react';
import { TrainingCourse } from '../../types';
import {
  buildDangKyKhoaHocSheetRow, formatTrainingTransferContent, FULL_TEAM_LEVEL_CONFIG, FullTeamLevel, getFullTeamSchedulesByLevel,
  getPackageSpecificFields, getPackageTypeLabel, isJuniorOpenScrimmageCourse, isScrimmagePackageType, isSeniorOpenScrimmageCourse,
  parseCourseSchedules, parseZaloRosterText, PRIVATE_COACHING_SKILLS, PRIVATE_LEARNER_COUNT_OPTIONS, resolveDatedScheduleOptions,
  resolveTrainingPackageCode, resolveTrainingPackageType, sanitizePackageDetails, SCRIMMAGE_POSITION_OPTIONS, TeamRosterMember, TrainingPackageDetails,
} from '../../shared/trainingPackages';
import { googleScriptSyncService, trainingService } from '../../services/api';
import { ShareButton } from '../common/ShareButton';

interface TrainingRegistrationModalProps {
  course: TrainingCourse | null;
  isOpen: boolean;
  initialNotes?: string;
  initialTargetSkill?: string;
  getPriceUnitLabel: (course: TrainingCourse) => string;
  onClose: () => void;
}

const DEFAULT_ROSTER = (): TeamRosterMember[] => Array.from({ length: 6 }, () => ({ fullName: '', position: 'Tự do' }));
const SCHEDULE_OPTIONS = [
  'Monday Evening (19:00 - 21:30)', 'Wednesday Evening (19:00 - 21:30)', 'Friday Evening (19:00 - 21:30)',
  'Saturday Evening (19:00 - 21:30)', 'Sunday Afternoon (14:00 - 16:30)', 'Coordinate Flexible Schedule with Coach',
] as const;
const LEVEL_OPTIONS = [
  { value: 'Intermediate', label: 'Intermediate (Junior / Phong trào khá)' },
  { value: 'Senior', label: 'Senior (Nâng cao / Chiến thuật 5-1)' },
  { value: 'Youth', label: 'Youth / Beginner (Cơ bản / Mới tập)' },
] as const;

const BANK_NO = '0002090671521';
const BANK_HOLDER = 'HOANG QUOC DUY';
const INP = 'dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs';
const OPT = 'bg-[#0B0D12] text-white';

const createInitialForm = (
  notes = '', skill = '', teamLevel: 'Senior' | 'Junior' | 'Intermediate' | 'Youth' = 'Intermediate', preferredTime: string = SCHEDULE_OPTIONS[0]
) => ({
  fullName: '', phone: '', email: '', teamLevel,
  preferredTime, notes, teamName: '', roster: DEFAULT_ROSTER(),
  primaryPosition: 'OH', secondaryPosition: '', heightCm: '', weightKg: '', spikeReachCm: '', blockReachCm: '', heightExperience: '',
  learnerCount: PRIVATE_LEARNER_COUNT_OPTIONS[0] as string,
  targetSkill: skill || (PRIVATE_COACHING_SKILLS[0] as string),
  orientationPosition: 'Tự do', physicalNotes: '',
});
type FormState = ReturnType<typeof createInitialForm>;

const Field: React.FC<{ label: React.ReactNode; labelClass?: string; children: React.ReactNode }> = ({
  label, labelClass = 'text-slate-300', children,
}) => (
  <div>
    <label className={`block font-semibold mb-1 ${labelClass}`}>{label}</label>
    {children}
  </div>
);

const PositionSelect: React.FC<{
  value: string; onChange: (v: string) => void; allowEmpty?: boolean; ariaLabel?: string; className?: string;
}> = ({ value, onChange, allowEmpty, ariaLabel, className = `${INP} cursor-pointer` }) => (
  <select value={value} aria-label={ariaLabel} onChange={(e) => onChange(e.target.value)} className={className}>
    {allowEmpty && <option value="" className={OPT}>— Không chọn</option>}
    {SCRIMMAGE_POSITION_OPTIONS.map((p) => <option key={p.value} value={p.value} className={OPT}>{p.label}</option>)}
  </select>
);

export const TrainingRegistrationModal: React.FC<TrainingRegistrationModalProps> = ({
  course, isOpen, initialNotes = '', initialTargetSkill = '', getPriceUnitLabel, onClose,
}) => {
  const [modalStep, setModalStep] = useState<'FORM' | 'PAYMENT_QR' | 'RECEIPT'>('FORM');
  const [form, setForm] = useState<FormState>(() => createInitialForm(initialNotes, initialTargetSkill));
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tx, setTx] = useState<{ code: string; memo: string; details: TrainingPackageDetails } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const patch = (next: Partial<FormState>) => setForm((p) => ({ ...p, ...next }));
  const packageType = useMemo(() => resolveTrainingPackageType(course), [course]);
  const isScrimmage = isScrimmagePackageType(packageType);
  const isFullTeam = packageType === 'FULL_TEAM_SCRIMMAGE';
  const isSeniorCard = isSeniorOpenScrimmageCourse(course), isJuniorCard = isJuniorOpenScrimmageCourse(course);
  const lockedLevel = isSeniorCard ? 'Senior' : isJuniorCard ? 'Junior' : null;
  const fullTeamLevel: FullTeamLevel = form.teamLevel === 'Junior' ? 'Junior' : 'Senior';
  const isSeniorOpen = packageType === 'OPEN_SCRIMMAGE' && (isSeniorCard || (!isJuniorCard && form.teamLevel === 'Senior'));
  const scheduleOptions = useMemo(() => {
    const raw = isFullTeam ? getFullTeamSchedulesByLevel(course, fullTeamLevel) : parseCourseSchedules(course);
    return resolveDatedScheduleOptions(raw.length ? raw : SCHEDULE_OPTIONS);
  }, [course, isFullTeam, fullTeamLevel]);

  useEffect(() => {
    if (!isOpen || !course) return;
    setModalStep('FORM');
    const defaultLevel = lockedLevel || (isFullTeam ? 'Senior' : /youth|beginner/i.test(course.level || '') ? 'Youth' : 'Intermediate');
    const rawInit = isFullTeam ? getFullTeamSchedulesByLevel(course, 'Senior') : parseCourseSchedules(course);
    const firstSlot = resolveDatedScheduleOptions(rawInit.length ? rawInit : SCHEDULE_OPTIONS)[0]?.value || SCHEDULE_OPTIONS[0];
    setForm((p) => ({ ...createInitialForm(initialNotes, initialTargetSkill, defaultLevel, firstSlot), fullName: p.fullName, phone: p.phone, email: p.email }));
    setPasteOpen(false);
    setPasteText('');
    setFormError(null);
    setTx(null);
  }, [isOpen, course?.id, course?.title, course?.schedule, initialNotes, initialTargetSkill, lockedLevel, isFullTeam]);

  const pkgCode = useMemo(() => resolveTrainingPackageCode(course, form.teamLevel), [course, form.teamLevel]);
  const liveMemo = useMemo(() => formatTrainingTransferContent(pkgCode, form.phone), [pkgCode, form.phone]);
  if (!isOpen || !course) return null;

  const feeLabel = isScrimmage ? 'Session Fee' : 'Tuition Fee';
  const receiptTitle = isScrimmage ? 'Scrimmage Booking Confirmed!' : 'Official Enrollment Confirmed!';
  const filledRosterCount = form.roster.filter((m) => m.fullName.trim()).length;

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const syncSheet = (status: string, code: string, memo: string, details: TrainingPackageDetails) =>
    googleScriptSyncService.syncToGoogleSheet(
      'DangKyKhoaHoc',
      buildDangKyKhoaHocSheetRow({
        registrationCode: code, packageName: course.title, fullName: form.fullName.trim(),
        phone: form.phone.replace(/\D/g, ''), email: form.email.trim(), level: form.teamLevel,
        preferredTime: form.preferredTime, amount: course.price, transferContent: memo,
        details, notes: form.notes.trim(), status,
      })
    );

  const buildDetails = (code: string, memo: string): TrainingPackageDetails =>
    sanitizePackageDetails({
      packageType, registrationCode: code, transferContent: memo, amount: course.price,
      ...(isFullTeam ? { teamName: form.teamName, roster: form.roster }
        : packageType === 'OPEN_SCRIMMAGE' ? { primaryPosition: form.primaryPosition, secondaryPosition: form.secondaryPosition, heightCm: form.heightCm, weightKg: form.weightKg, spikeReachCm: form.spikeReachCm, blockReachCm: form.blockReachCm, heightExperience: form.heightExperience }
        : packageType === 'PRIVATE_COACHING' ? { learnerCount: form.learnerCount, targetSkill: form.targetSkill }
        : { orientationPosition: form.orientationPosition, physicalNotes: form.physicalNotes }),
    })!;

  const handleApplyZaloPaste = () => {
    const parsed = parseZaloRosterText(pasteText, 10);
    if (!parsed.length) return setFormError('Không nhận diện được dòng thành viên nào. Hãy nhập dạng "1. Nguyễn Văn A - OH".');
    while (parsed.length < 6) parsed.push({ fullName: '', position: 'Tự do' });
    patch({ roster: parsed });
    setPasteOpen(false);
    setPasteText('');
    setFormError(null);
  };

  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = form.fullName.trim();
    const cleanPhone = form.phone.replace(/\D/g, '');
    const cleanEmail = form.email.trim();
    if (cleanName.length < 2) return setFormError('Vui lòng nhập họ và tên hợp lệ.');
    if (cleanPhone.length < 8) return setFormError('Vui lòng nhập số điện thoại / Zalo hợp lệ (ít nhất 8 chữ số).');
    if (isFullTeam) {
      if (!form.teamName.trim()) return setFormError('Vui lòng nhập Tên Team / CLB của bạn.');
      if (!cleanEmail) return setFormError('Vui lòng nhập Email của đội trưởng để nhận xác nhận lịch đấu.');
      if (filledRosterCount < 6) return setFormError(`Gói Full Team yêu cầu ít nhất 6 thành viên (hiện có ${filledRosterCount}/6).`);
    }
    if (packageType === 'OPEN_SCRIMMAGE') {
      const h = Number(form.heightCm), w = Number(form.weightKg);
      if (!Number.isFinite(h) || h < 140 || h > 220) return setFormError('Vui lòng nhập chiều cao hợp lệ (140–220 cm).');
      if (!Number.isFinite(w) || w < 35 || w > 150) return setFormError('Vui lòng nhập cân nặng hợp lệ (35–150 kg).');
    }
    if (packageType === 'PRIVATE_COACHING' && !form.targetSkill.trim()) {
      return setFormError('Vui lòng chọn hoặc nhập kỹ năng trọng tâm muốn cải thiện.');
    }

    setBusy(true);
    try {
      const code = `TR-${Date.now().toString().slice(-6)}`;
      const memo = formatTrainingTransferContent(pkgCode, cleanPhone);
      const details = buildDetails(code, memo);
      setTx({ code, memo, details });
      try {
        await trainingService.register({
          courseId: course.id, courseTitle: course.title, fullName: cleanName, email: cleanEmail, phone: cleanPhone,
          level: form.teamLevel === 'Intermediate' ? 'Junior' : form.teamLevel,
          position: details.primaryPosition || details.orientationPosition || '',
          targetSkill: details.targetSkill || '', preferredTimeSlot: form.preferredTime,
          amount: course.price, code, transferContent: memo, notes: form.notes.trim(), packageDetails: details,
        });
      } catch (err) {
        console.warn('Backend offline, proceeding with instant VietQR generation:', err);
      }
      syncSheet('Pending', code, memo, details);
      setModalStep('PAYMENT_QR');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPaid = () => {
    if (!tx) return;
    setBusy(true);
    try {
      syncSheet('ĐÃ XÁC NHẬN CHUYỂN KHOẢN (CONFIRMED)', tx.code, tx.memo, tx.details);
      setModalStep('RECEIPT');
    } finally {
      setBusy(false);
    }
  };

  const transferMemo = tx?.memo || liveMemo;
  const qrUrl = `https://img.vietqr.io/image/MB-${BANK_NO}-compact2.png?amount=${course.price}&addInfo=${encodeURIComponent(transferMemo)}&accountName=${encodeURIComponent(BANK_HOLDER)}`;
  const paymentRows = [
    { key: 'bank', label: 'Bank Name', value: 'MB Bank (Military Bank)', cls: 'font-bold text-white' },
    { key: 'acc', label: 'Account Number', value: BANK_NO, copy: BANK_NO, cls: 'font-mono font-black text-amber-400 text-sm' },
    { key: 'holder', label: 'Account Holder', value: BANK_HOLDER, cls: 'font-bold text-white uppercase' },
    { key: 'amt', label: feeLabel, value: `${course.price.toLocaleString('vi-VN')} VND`, copy: String(course.price), cls: 'font-mono font-black text-emerald-400 text-sm' },
    { key: 'memo', label: 'Transfer Reference', value: transferMemo, copy: transferMemo, cls: 'font-mono font-black text-amber-400 text-xs break-all' },
  ];
  const receiptRows: Array<{ label: string; value: string; cls?: string }> = [
    { label: 'Registration Code:', value: tx?.code || '', cls: 'font-mono font-bold text-amber-400' },
    { label: isScrimmage ? 'Package Booked:' : 'Package Enrolled:', value: course.title, cls: 'font-bold text-white' },
    ...(isFullTeam
      ? [
          { label: 'Tinh thần buổi tập:', value: 'Giao lưu vui vẻ, rèn sức khỏe & ra mồ hôi (Không kèo)', cls: 'font-semibold text-emerald-300' },
          ...(tx?.details.teamName ? [{ label: 'Team / Club:', value: tx.details.teamName, cls: 'font-bold text-amber-300' }] : []),
        ]
      : getPackageSpecificFields(tx?.details).map((f) => ({ label: `${f.receiptLabel}:`, value: f.value, cls: 'font-semibold text-white' }))),
    { label: 'Squad Level:', value: form.teamLevel, cls: 'font-semibold text-amber-400' },
    { label: 'Preferred Schedule:', value: form.preferredTime, cls: 'font-semibold text-white' },
    { label: isFullTeam ? 'Captain Contact:' : 'Athlete Contact:', value: form.email.trim() ? `${form.phone} · ${form.email.trim()}` : form.phone, cls: 'font-mono text-white break-all' },
    { label: 'Transfer Reference:', value: transferMemo, cls: 'font-mono font-bold text-amber-400' },
    { label: `${feeLabel}:`, value: `${course.price.toLocaleString('vi-VN')} VND`, cls: 'font-mono font-bold text-emerald-400' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in" onClick={onClose}>
      <div className="w-full max-w-xl md:max-w-2xl dva-glass-modal text-white overflow-hidden max-h-[90dvh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="bg-white/[0.03] px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center font-black text-white text-sm shadow-md shrink-0">DVA</div>
            <div className="truncate">
              <h3 className="font-heading font-black text-sm sm:text-base text-white truncate">
                {modalStep === 'FORM' ? `${isScrimmage ? 'Book' : 'Enroll'}: ${course.title}`
                  : modalStep === 'PAYMENT_QR' ? (isScrimmage ? 'Scan VietQR to Confirm Scrimmage Slot' : 'Scan VietQR to Complete Enrollment')
                  : receiptTitle}
              </h3>
              <p className="text-[11px] sm:text-xs text-amber-400 font-sans tabular-nums truncate">
                {course.price.toLocaleString('en-US')} VND {getPriceUnitLabel(course)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-2">
            <ShareButton
              url={`${window.location.origin}/services/training-scrimmage?book=${encodeURIComponent(course.id)}`}
              title={course.title}
              text={course.description}
              className="bg-white/[0.05] hover:bg-white/[0.12] border-white/15 text-slate-200 hover:text-white"
            />
            <button type="button" onClick={onClose} aria-label="Close registration modal" className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto no-scrollbar space-y-4 sm:space-y-5 text-xs pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {modalStep === 'FORM' && (
            <form onSubmit={handleProceedToPayment} className="space-y-4">
              {isFullTeam && (
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-emerald-100 leading-relaxed">
                  🤝 <strong className="text-emerald-200">Lưu ý buổi giao lưu:</strong> Chia đội đánh giao lưu vui vẻ, rèn luyện sức khỏe &amp; ra mồ hôi — hoàn toàn không kèo độ / không ăn thua.
                </div>
              )}
              {isSeniorOpen && (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-100 leading-relaxed">
                  🏐 <strong className="text-amber-200">Tiêu chuẩn tham gia Open Scrimmage (Senior):</strong> Trận đấu giao lưu vui vẻ nhưng <strong className="text-white">level tốt &amp; nhịp độ cao</strong> — yêu cầu người chơi <strong className="text-white">nắm vững luật xoay cầu 5-1</strong>, <strong className="text-white">kỹ năng đạt từ 7/10 trở lên</strong> và <strong className="text-white">tối thiểu bắt bước 1 ổn định</strong> để đảm bảo chất lượng chuyên môn cho cả sân.
                </div>
              )}
              {isJuniorCard && (
                <div className="rounded-2xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-sky-100 leading-relaxed">
                  🏐 <strong className="text-sky-200">Tiêu chuẩn tham gia Open Scrimmage (Junior):</strong> Buổi giao lưu cọ xát vui vẻ dành cho trình độ <strong className="text-white">cơ bản – trung bình khá</strong>; người chơi nắm được luật thi đấu cơ bản, biết di chuyển theo vị trí và giữ bóng qua lưới ổn định.
                </div>
              )}

              <div className="bg-white/[0.035] p-4 rounded-2xl border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                    {isScrimmage ? 'Selected Scrimmage Package' : 'Selected Training Program'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-300 border border-orange-500/35">
                    {getPackageTypeLabel(packageType)}
                  </span>
                </div>
                <h4 className="font-heading font-black text-base text-amber-400">{course.title}</h4>
                <p className="text-[11px] text-slate-300">{course.description}</p>
                <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                  <span>Schedule: {course.schedule}</span>
                  <strong className="text-white">{course.price.toLocaleString('en-US')} VND</strong>
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {isFullTeam ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Tên Đội Trưởng / Người đại diện *">
                    <input type="text" required value={form.fullName} onChange={(e) => patch({ fullName: e.target.value })} placeholder="VD: Nguyễn Văn A" className={INP} />
                  </Field>
                  <Field label="Tên Team / CLB *">
                    <input type="text" required value={form.teamName} onChange={(e) => patch({ teamName: e.target.value })} placeholder="VD: CLB Bóng chuyền Bách Khoa" className={INP} />
                  </Field>
                </div>
              ) : (
                <Field label="Họ và tên (Full Name) *">
                  <input type="text" required value={form.fullName} onChange={(e) => patch({ fullName: e.target.value })} placeholder="VD: Nguyễn Minh Quân / Alex Nguyen" className={INP} />
                </Field>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="SĐT / Zalo *">
                  <input type="tel" required value={form.phone} onChange={(e) => patch({ phone: e.target.value })} placeholder="0869 134 285" className={`${INP} font-sans tabular-nums`} />
                </Field>
                <Field label={`Email ${isFullTeam ? '*' : '(Tùy chọn)'}`}>
                  <input type="email" required={isFullTeam} value={form.email} onChange={(e) => patch({ email: e.target.value })} placeholder={isFullTeam ? 'captain@gmail.com' : 'athlete@gmail.com (Optional)'} className={INP} />
                </Field>
              </div>

              <div className={`grid grid-cols-1 ${isFullTeam ? 'gap-3' : 'sm:grid-cols-2 gap-3'}`}>
                <Field label={isFullTeam ? '1. Chọn Trình Độ Đội (Squad Level) *' : packageType === 'PRIVATE_COACHING' ? 'Trình độ hiện tại *' : 'Trình độ / Cấp độ *'} labelClass={isFullTeam ? 'text-amber-300' : 'text-slate-300'}>
                  {isFullTeam ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(['Senior', 'Junior'] as const).map((lvl) => (
                          <button key={lvl} type="button" onClick={() => patch({ teamLevel: lvl, preferredTime: resolveDatedScheduleOptions(getFullTeamSchedulesByLevel(course, lvl))[0]?.value || '' })} className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${fullTeamLevel === lvl ? (lvl === 'Senior' ? 'bg-amber-500/18 border-amber-400 text-white' : 'bg-sky-500/18 border-sky-400 text-white') : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'}`}>
                            <div className={`font-bold text-xs ${fullTeamLevel === lvl ? (lvl === 'Senior' ? 'text-amber-300' : 'text-sky-300') : 'text-white'}`}>{FULL_TEAM_LEVEL_CONFIG[lvl].label}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{lvl === 'Senior' ? 'Lịch: Thứ 2 • Thứ 4 • Thứ 7' : 'Lịch: Thứ 6 • Chủ Nhật'}</div>
                          </button>
                        ))}
                      </div>
                      <div className={`rounded-2xl border px-3.5 py-2.5 text-[11px] sm:text-xs leading-relaxed ${fullTeamLevel === 'Senior' ? 'border-amber-500/35 bg-amber-500/10 text-amber-100' : 'border-sky-400/35 bg-sky-500/10 text-sky-100'}`}>
                        🏐 <strong className={fullTeamLevel === 'Senior' ? 'text-amber-200' : 'text-sky-200'}>Tiêu chuẩn tối thiểu Level {fullTeamLevel}:</strong> {FULL_TEAM_LEVEL_CONFIG[fullTeamLevel].notice}{' '}
                        <span className="text-emerald-200 font-medium">(Giao lưu vui vẻ, rèn sức khỏe — không kèo độ)</span>
                      </div>
                    </div>
                  ) : lockedLevel ? (
                    <div className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between ${lockedLevel === 'Senior' ? 'bg-amber-500/12 border-amber-400/40 text-amber-200' : 'bg-sky-500/12 border-sky-400/40 text-sky-200'}`}>
                      <span>{lockedLevel === 'Senior' ? 'Senior (Nâng cao / Chiến thuật 5-1)' : 'Junior (Cơ bản – Trung bình khá)'}</span>
                      <span className="text-[10px] uppercase tracking-wider opacity-80">Theo gói</span>
                    </div>
                  ) : (
                    <select value={form.teamLevel} onChange={(e) => patch({ teamLevel: e.target.value as FormState['teamLevel'] })} className={`${INP} cursor-pointer`}>
                      {LEVEL_OPTIONS.map((o) => <option key={o.value} value={o.value} className={OPT}>{o.label}</option>)}
                    </select>
                  )}
                </Field>
                <Field label={isFullTeam ? `2. Khung giờ / Lịch đấu Level ${fullTeamLevel} *` : 'Khung giờ / Lịch tập mong muốn *'}>
                  <select value={form.preferredTime} onChange={(e) => patch({ preferredTime: e.target.value })} className={`${INP} cursor-pointer`}>
                    {scheduleOptions.map((opt) => <option key={opt.value} value={opt.value} className={OPT}>{opt.label}</option>)}
                  </select>
                </Field>
              </div>

              <div className="p-3.5 sm:p-4 bg-orange-500/[0.06] border border-orange-500/35 rounded-2xl space-y-3">
                {isFullTeam && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-amber-300 font-bold flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          <span>Danh sách thành viên &amp; Vị trí (6–10 người) *</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Đã điền <strong className="text-white">{filledRosterCount}</strong> / {form.roster.length} dòng (tối thiểu 6 thành viên)
                        </p>
                      </div>
                      <button type="button" onClick={() => setPasteOpen((v) => !v)} className="px-3 min-h-[34px] rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                        <ClipboardPaste className="w-3.5 h-3.5" />
                        <span>Dán nhanh danh sách từ Zalo</span>
                      </button>
                    </div>

                    {pasteOpen && (
                      <div className="p-3 rounded-xl bg-black/40 border border-sky-500/30 space-y-2">
                        <label className="block text-[11px] text-sky-200 font-semibold">
                          Dán danh sách nhiều dòng từ Zalo (VD: <code className="text-amber-300">1. Nguyễn Văn A - OH</code>)
                        </label>
                        <textarea rows={4} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder={`1. Nguyễn Văn A - OH\n2. Trần Văn B - OP\n3. Lê Văn C - MB\n4. Phạm Văn D - S\n5. Hoàng Văn E - L\n6. Đỗ Văn F - Tự do`} className="dva-glass-input w-full px-3 py-2 text-[16px] sm:text-xs font-mono" />
                        <div className="flex items-center justify-end gap-2">
                          <button type="button" onClick={() => { setPasteOpen(false); setPasteText(''); }} className="px-3 py-1.5 rounded-full bg-white/[0.06] text-slate-300 text-[11px] font-semibold cursor-pointer">Đóng</button>
                          <button type="button" onClick={handleApplyZaloPaste} className="px-3.5 py-1.5 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-extrabold cursor-pointer">Điền tự động vào danh sách</button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      {form.roster.map((m, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                          <span className="col-span-1 text-[11px] font-mono font-bold text-slate-400 text-center">#{idx + 1}</span>
                          <input type="text" required={idx < 6} value={m.fullName} onChange={(e) => patch({ roster: form.roster.map((r, i) => (i === idx ? { ...r, fullName: e.target.value } : r)) })} placeholder={`Họ và tên thành viên ${idx + 1}${idx < 6 ? ' *' : ''}`} className="col-span-7 sm:col-span-6 dva-glass-input px-3 py-2 text-[16px] sm:text-xs" />
                          <PositionSelect value={m.position} ariaLabel={`Vị trí thành viên ${idx + 1}`} onChange={(position) => patch({ roster: form.roster.map((r, i) => (i === idx ? { ...r, position } : r)) })} className={`${idx >= 6 ? 'col-span-3 sm:col-span-4' : 'col-span-4 sm:col-span-5'} dva-glass-input px-2.5 py-2 text-[16px] sm:text-xs cursor-pointer`} />
                          {idx >= 6 && (
                            <button type="button" onClick={() => patch({ roster: form.roster.filter((_, i) => i !== idx) })} aria-label={`Xóa thành viên ${idx + 1}`} className="col-span-1 h-8 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {form.roster.length < 10 && (
                      <button type="button" onClick={() => patch({ roster: [...form.roster, { fullName: '', position: 'Tự do' }] })} className="w-full py-2 rounded-xl border border-dashed border-orange-400/40 hover:border-orange-400/70 bg-white/[0.02] hover:bg-white/[0.05] text-amber-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ Thêm thành viên ({form.roster.length}/10)</span>
                      </button>
                    )}
                  </>
                )}

                {packageType === 'OPEN_SCRIMMAGE' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Vị trí sở trường (Primary Position) *" labelClass="text-amber-300">
                        <PositionSelect value={form.primaryPosition} onChange={(primaryPosition) => patch({ primaryPosition })} />
                      </Field>
                      <Field label="Vị trí dự phòng (Tùy chọn)">
                        <PositionSelect value={form.secondaryPosition} allowEmpty onChange={(secondaryPosition) => patch({ secondaryPosition })} />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {([
                        ['heightCm', 'Chiều cao (cm) *', 140, 220, 'VD: 178', true],
                        ['weightKg', 'Cân nặng (kg) *', 35, 150, 'VD: 70', true],
                        ['spikeReachCm', 'Sức bật đà / Spike Reach (cm)', 20, 400, 'VD: 315 cm (tầm với) hoặc 75 cm', false],
                        ['blockReachCm', 'Sức bật chắn / Block Reach (cm)', 20, 380, 'VD: 300 cm (tầm với) hoặc 60 cm', false],
                      ] as const).map(([key, label, min, max, ph, req]) => (
                        <Field key={key} label={label} labelClass={req ? 'text-amber-300' : 'text-slate-300'}>
                          <input type="number" inputMode="numeric" required={req} min={min} max={max} value={form[key]} onChange={(e) => patch({ [key]: e.target.value })} placeholder={ph} className={`${INP} tabular-nums`} />
                        </Field>
                      ))}
                    </div>
                    <Field label="Kinh nghiệm thi đấu / Ghi chú kỹ năng (Tùy chọn)">
                      <input type="text" value={form.heightExperience} onChange={(e) => patch({ heightExperience: e.target.value })} placeholder="VD: Chơi phong trào 3 năm, đánh 5-1 tốt" className={INP} />
                    </Field>
                  </>
                )}

                {packageType === 'PRIVATE_COACHING' && (
                  <>
                    <Field label="Số lượng người học cùng *" labelClass="text-amber-300">
                      <div className="grid grid-cols-2 gap-2">
                        {PRIVATE_LEARNER_COUNT_OPTIONS.map((opt) => (
                          <button key={opt} type="button" onClick={() => patch({ learnerCount: opt })} className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${form.learnerCount === opt ? 'bg-orange-500/20 border-orange-400 text-amber-200' : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/[0.06]'}`}>{opt}</button>
                        ))}
                      </div>
                    </Field>
                    <Field label="Kỹ năng trọng tâm muốn cải thiện *" labelClass="text-amber-300">
                      <select value={(PRIVATE_COACHING_SKILLS as readonly string[]).includes(form.targetSkill) ? form.targetSkill : '__CUSTOM__'} onChange={(e) => e.target.value !== '__CUSTOM__' && patch({ targetSkill: e.target.value })} className={`${INP} cursor-pointer mb-2`}>
                        {PRIVATE_COACHING_SKILLS.map((s) => <option key={s} value={s} className={OPT}>{s}</option>)}
                        {!(PRIVATE_COACHING_SKILLS as readonly string[]).includes(form.targetSkill) && <option value="__CUSTOM__" className={OPT}>{form.targetSkill}</option>}
                      </select>
                      <input type="text" required value={form.targetSkill} onChange={(e) => patch({ targetSkill: e.target.value })} placeholder="Hoặc ghi rõ kỹ năng cụ thể (VD: Đệm bước 1, Đà đập 3 bước, Phát bóng bay)" className="dva-glass-input w-full px-3.5 py-2 text-[16px] sm:text-xs" />
                    </Field>
                  </>
                )}

                {packageType === 'GROUP_TRAINING' && (
                  <>
                    <Field label="Vị trí muốn định hướng" labelClass="text-amber-300">
                      <PositionSelect value={form.orientationPosition} onChange={(orientationPosition) => patch({ orientationPosition })} />
                    </Field>
                    <Field label="Chiều cao / Thể trạng / Tiền sử chấn thương cần lưu ý (Tùy chọn)">
                      <input type="text" value={form.physicalNotes} onChange={(e) => patch({ physicalNotes: e.target.value })} placeholder="VD: 1m72, 65kg, từng lật cổ chân phải nên cần khởi động kỹ" className={INP} />
                    </Field>
                  </>
                )}
              </div>

              <Field label={isFullTeam ? 'Ghi chú đối thủ / Yêu cầu kèo đấu (Tùy chọn)' : 'Ghi chú thêm cho HLV / BTC (Tùy chọn)'}>
                <textarea rows={2} value={form.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder={isFullTeam ? 'VD: Muốn giao lưu với đội trình độ tương đương, lưới 2m43, đánh 3-5 set...' : 'VD: Yêu cầu thêm về lịch tập, mục tiêu cá nhân...'} className={INP} />
              </Field>

              <div className="bg-white/[0.035] p-3.5 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Transfer Reference (Nội dung chuyển khoản):</span>
                  <span className="font-mono font-bold text-amber-400">{form.phone.replace(/\D/g, '') ? liveMemo : `DVA ${pkgCode} [PHONE_NUMBER]`}</span>
                </div>
                <span className="px-2.5 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-500/35 rounded-full font-mono text-[10px]">Code: {pkgCode}</span>
              </div>

              <button type="submit" disabled={busy} className="w-full py-3.5 px-6 bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white font-bold rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_28px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                <span>{busy ? 'Creating Registration...' : 'Proceed to VietQR Payment'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {modalStep === 'PAYMENT_QR' && (
            <div className="space-y-5">
              <div className="bg-amber-950/40 border border-amber-800/80 rounded-2xl p-4 flex items-center gap-3">
                <QrCode className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <strong className="text-white block">Official DVA VietQR Payment Gateway</strong>
                  <span className="text-slate-300">Please scan the dynamic VietQR code below using your banking app to confirm your {isScrimmage ? 'scrimmage slot' : 'enrollment slot'}.</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
                <div className="flex flex-col items-center justify-center bg-white p-3.5 rounded-2xl shadow-lg border border-slate-300">
                  <img src={qrUrl} alt="DVA VietQR Payment" className="w-48 h-48 sm:w-56 sm:h-56 object-contain" />
                  <span className="text-[10px] text-slate-700 font-mono font-bold mt-1 text-center">Auto-detects MB Bank · {course.price.toLocaleString('vi-VN')} VND</span>
                </div>

                <div className="space-y-3 bg-[#0B0F19] p-4 rounded-2xl border border-slate-800">
                  {paymentRows.map((row, idx) => (
                    <div key={row.key} className={`flex justify-between items-center gap-2 ${idx < paymentRows.length - 1 ? 'border-b border-slate-800 pb-2' : ''}`}>
                      <div className="min-w-0">
                        <span className="text-slate-500 block text-[10px] uppercase font-bold">{row.label}</span>
                        <span className={row.cls}>{row.value}</span>
                      </div>
                      {row.copy && (
                        <button type="button" onClick={() => copyText(row.copy!, row.key)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-200 flex items-center gap-1 shrink-0 cursor-pointer">
                          {copiedField === row.key ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedField === row.key ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <button type="button" disabled={busy} onClick={handleConfirmPaid} className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                  <Check className="w-4 h-4" />
                  <span>{busy ? 'Confirming...' : 'I Have Completed Bank Transfer'}</span>
                </button>
                <button type="button" onClick={() => setModalStep('FORM')} className="w-full py-2 text-slate-400 hover:text-white cursor-pointer">Back to Registration Details</button>
              </div>
            </div>
          )}

          {modalStep === 'RECEIPT' && (
            <div className="space-y-5 text-center py-4">
              <div className="w-16 h-16 bg-emerald-950 border-2 border-emerald-500 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-xl shadow-emerald-950/60">
                <Check className="w-9 h-9 stroke-[3]" />
              </div>
              <div>
                <h4 className="font-heading font-black text-2xl text-white">{receiptTitle}</h4>
                <p className="text-slate-300 mt-1 max-w-md mx-auto">
                  Thank you, <strong className="text-white">{form.fullName}</strong>! Your {isScrimmage ? 'booking' : 'registration'} for <strong>{course.title}</strong> has been received and recorded.
                </p>
              </div>
              <div className="bg-[#0B0F19] rounded-2xl p-4 border border-slate-800 text-left space-y-2">
                {receiptRows.map((row, idx) => (
                  <div key={row.label} className={`flex justify-between gap-3 ${idx < receiptRows.length - 1 || (isFullTeam && tx?.details.roster?.length) ? 'border-b border-slate-800 pb-2' : ''}`}>
                    <span className="text-slate-400 shrink-0">{row.label}</span>
                    <span className={`text-right ${row.cls || 'text-white'}`}>{row.value}</span>
                  </div>
                ))}
                {isFullTeam && tx?.details.roster && tx.details.roster.length > 0 && (
                  <div className="space-y-1 pt-0.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Squad Roster:</span>
                      <span className="font-semibold text-white">{tx.details.roster.length} players</span>
                    </div>
                    <div className="text-[11px] text-slate-300 leading-relaxed">
                      {tx.details.roster.map((m, i) => `${i + 1}. ${m.fullName} (${m.position})`).join(' · ')}
                    </div>
                  </div>
                )}
              </div>
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-red-950/60 to-orange-950/40 border border-orange-700/60 text-slate-200 space-y-1">
                <div className="font-bold text-orange-400 flex items-center justify-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Immediate Hotline / Zalo Support</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {isScrimmage
                    ? <>Need urgent court confirmation or match-making support? Contact Team Lead Duy via Zalo: <strong className="font-mono text-white">0768 299 329</strong>.</>
                    : <>Need urgent court confirmation or want to schedule your training/coaching slot right away? Contact Head Coach Duy via Zalo: <strong className="font-mono text-white">0768 299 329</strong>.</>}
                </p>
              </div>
              <button type="button" onClick={onClose} className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors cursor-pointer">
                {isScrimmage ? 'Done & Return to Scrimmage Packages' : 'Done & Return to Training Programs'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
