import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Eye,
  Pencil,
  Copy,
  Check,
  Phone,
  Mail,
  User,
  GraduationCap,
  Clock,
  FileText,
  ChevronDown,
  Loader2,
  Calendar,
  Hash,
  Sparkles,
  CheckCircle2,
  XCircle,
  Users,
  Send,
  MapPin,
} from 'lucide-react';
import { Court, TrainingCourse, TrainingRegistration, VolleyballVenue } from '../../../../types';
import { trainingService } from '../../../../services/api';
import {
  buildRefundVietQrUrl,
  formatRosterForZaloCopy,
  formatTrainingTransferContent,
  getPackageSpecificFields,
  getPackageTypeLabel,
  resolveTrainingPackageCode,
  resolveTrainingPackageType,
} from '../../../../shared/trainingPackages';

export type RegistrationModalMode = 'view' | 'edit';

export interface RegistrationEditPayload {
  fullName: string;
  phone: string;
  email: string;
  courseId: string;
  courseTitle: string;
  experienceLevel: string;
  preferredTimeSlot: string;
  notes: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
}

export interface RegistrationDetailModalProps {
  isOpen: boolean;
  registration: TrainingRegistration | null;
  mode: RegistrationModalMode;
  onModeChange: (mode: RegistrationModalMode) => void;
  courses: TrainingCourse[];
  courts?: Court[];
  venues?: VolleyballVenue[];
  canEdit: boolean;
  onClose: () => void;
  onSave: (id: string, payload: RegistrationEditPayload) => Promise<void>;
  onQuickStatusChange?: (
    id: string,
    status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
  ) => Promise<void>;
  onStatusSynced?: (id: string, status: 'PENDING' | 'CONFIRMED' | 'CANCELLED', packageDetails?: TrainingRegistration['packageDetails']) => void;
  onOpenGuestSessionEmail?: (registration: TrainingRegistration) => void;
  onNotify?: (msg: string, ms?: number) => void;
}

const DEFAULT_GATE_IMAGE = 'https://res.cloudinary.com/dsezvx7xf/image/upload/v1793177550/4855e108-747c-4517-8f29-eb130796805b.png';
const DEFAULT_VENUE = { id: 'dva-btl', courtName: 'Nhà thi đấu Thông Tin (Sân BTL Thông Tin)', courtAddress: '155 Trường Chinh, Thanh Xuân, Hà Nội', mapsUrl: 'https://maps.app.goo.gl/hkqofjzojcUoE39M7', gateImageUrl: DEFAULT_GATE_IMAGE, entryNote: 'Đi thẳng vào cổng chính, gửi xe máy/ô tô ngay trong khuôn viên nhà thi đấu trước khi vào sân.' };

const SKILL_LEVEL_OPTIONS = [
  { value: 'Junior', label: 'Junior — Trung cấp & Nền tảng' },
  { value: 'Senior', label: 'Senior — Nâng cao & Chiến thuật' },
  { value: 'Youth', label: 'Youth — Thanh thiếu niên / Nhập môn' },
] as const;

const STATUS_OPTIONS: Array<{
  value: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  label: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    value: 'PENDING',
    label: 'PENDING — Chờ xác nhận',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  {
    value: 'CONFIRMED',
    label: 'CONFIRMED — Đã xác nhận',
    dotClass: 'bg-emerald-400',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  {
    value: 'CANCELLED',
    label: 'CANCELLED — Đã hủy',
    dotClass: 'bg-rose-400',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
];

function getStatusBadgeClass(status: TrainingRegistration['status']): string {
  if (status === 'CONFIRMED') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  if (status === 'CANCELLED') return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
}

function getLevelBadgeClass(level: string): string {
  const upper = (level || '').toUpperCase();
  if (upper.includes('SENIOR')) return 'bg-orange-500/15 text-orange-300 border-orange-500/35';
  if (upper.includes('YOUTH')) return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
  return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
}

function normalizeSkillLevel(raw?: string): string {
  const trimmed = (raw || '').trim();
  const upper = trimmed.toUpperCase();
  if (upper === 'SENIOR') return 'Senior';
  if (upper === 'JUNIOR') return 'Junior';
  if (upper === 'YOUTH') return 'Youth';
  return trimmed || 'Junior';
}

function formatRegistrationDate(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildInitialForm(reg: TrainingRegistration): RegistrationEditPayload {
  return {
    fullName: reg.fullName || '',
    phone: reg.phone || '',
    email: reg.email || '',
    courseId: reg.courseId || '',
    courseTitle: reg.courseTitle || '',
    experienceLevel: normalizeSkillLevel(reg.experienceLevel),
    preferredTimeSlot: reg.preferredTimeSlot || '',
    notes: reg.notes || '',
    status: reg.status || 'PENDING',
  };
}

export const RegistrationDetailModal: React.FC<RegistrationDetailModalProps> = ({
  isOpen,
  registration,
  mode,
  onModeChange,
  courses,
  courts = [],
  venues = [],
  canEdit,
  onClose,
  onSave,
  onQuickStatusChange,
  onStatusSynced,
  onOpenGuestSessionEmail,
  onNotify,
}) => {
  const [form, setForm] = useState<RegistrationEditPayload>({
    fullName: '',
    phone: '',
    email: '',
    courseId: '',
    courseTitle: '',
    experienceLevel: 'Junior',
    preferredTimeSlot: '',
    notes: '',
    status: 'PENDING',
  });
  const [saving, setSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | 'notes' | 'id' | 'transfer' | 'refundAcct' | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [sendingGuide, setSendingGuide] = useState(false);
  const [selectedVenueId, setSelectedVenueId] = useState(DEFAULT_VENUE.id);
  const [guideForm, setGuideForm] = useState({ ...DEFAULT_VENUE, customNote: '' });
  const [rejectOpen, setRejectOpen] = useState(false);
  const [sendingReject, setSendingReject] = useState(false);
  const [rejectForm, setRejectForm] = useState<{ resolutionType: 'REFUND' | 'ROLLOVER' | 'NOT_PAID'; nextAvailableNote: string; memberRegisterUrl: string }>(() => ({ resolutionType: 'REFUND', nextAvailableNote: '', memberRegisterUrl: `${typeof window !== 'undefined' ? window.location.origin : 'https://dva-volleyball-hanoi.com'}/register` }));

  const venueOptions = useMemo(() => {
    const list = [DEFAULT_VENUE];
    const seen = new Set([DEFAULT_VENUE.courtName.toLowerCase()]);
    const add = (id: string, name?: string | null, addr?: string | null, img?: string | null, note?: string | null, lat?: number, lng?: number) => {
      const n = (name || '').trim();
      if (!n || seen.has(n.toLowerCase())) return;
      seen.add(n.toLowerCase());
      const a = (addr || DEFAULT_VENUE.courtAddress).trim();
      list.push({ id, courtName: n, courtAddress: a, mapsUrl: lat && lng ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : `https://maps.google.com/?q=${encodeURIComponent(`${n}, ${a}`)}`, gateImageUrl: img && /^https?:\/\//i.test(img) ? img : DEFAULT_GATE_IMAGE, entryNote: note?.trim() || DEFAULT_VENUE.entryNote });
    };
    courts.forEach((c) => add(`c:${c.id}`, c.name, c.address, c.imageUrl));
    venues.forEach((v) => !v.isClosed && add(`v:${v.id}`, v.name, v.address, v.coverUrl || v.imageUrl, v.entryNote, v.latitude, v.longitude));
    return list;
  }, [courts, venues]);

  const [openDropdown, setOpenDropdown] = useState<'course' | 'level' | 'status' | null>(null);
  const courseDropdownRef = useRef<HTMLDivElement>(null);
  const levelDropdownRef = useRef<HTMLDivElement>(null);
  const statusDropdownRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const effectiveMode: RegistrationModalMode = canEdit ? mode : 'view';

  useEffect(() => {
    if (registration) {
      setForm(buildInitialForm(registration));
      setErrorMsg(null);
      setOpenDropdown(null);
    }
  }, [registration, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setOpenDropdown(null);
      setCopiedField(null);
      setErrorMsg(null);
      setGuideOpen(false);
      setRejectOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        openDropdown === 'course' &&
        courseDropdownRef.current &&
        !courseDropdownRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      } else if (
        openDropdown === 'level' &&
        levelDropdownRef.current &&
        !levelDropdownRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      } else if (
        openDropdown === 'status' &&
        statusDropdownRef.current &&
        !statusDropdownRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdown) {
          setOpenDropdown(null);
        } else if (!saving) {
          onClose();
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, openDropdown, saving, onClose]);

  const matchedCourse = useMemo(() => {
    if (!registration) return undefined;
    return courses.find((c) => c.id === registration.courseId);
  }, [courses, registration]);

  const selectedCourseOption = useMemo(() => {
    return courses.find((c) => c.id === form.courseId);
  }, [courses, form.courseId]);

  const levelOptions = useMemo(() => {
    const base: Array<{ value: string; label: string }> = [...SKILL_LEVEL_OPTIONS];
    if (
      form.experienceLevel &&
      !base.some((opt) => opt.value.toLowerCase() === form.experienceLevel.toLowerCase())
    ) {
      base.push({ value: form.experienceLevel, label: form.experienceLevel });
    }
    return base;
  }, [form.experienceLevel]);

  if (!isOpen || !registration) return null;

  const displayCode =
    registration.code ||
    registration.registrationCode ||
    registration.packageDetails?.registrationCode ||
    (registration.id.length > 16 ? `${registration.id.slice(0, 14)}…` : registration.id);

  const pkgDetails = registration.packageDetails || null;
  const resolvedPkgType =
    pkgDetails?.packageType ||
    resolveTrainingPackageType(
      matchedCourse || { id: registration.courseId, title: registration.courseTitle }
    );
  const resolvedTransferRef =
    registration.transferContent ||
    pkgDetails?.transferContent ||
    formatTrainingTransferContent(
      resolveTrainingPackageCode(
        matchedCourse || { id: registration.courseId, title: registration.courseTitle },
        registration.experienceLevel
      ),
      registration.phone
    );
  const hasRoster = Boolean(pkgDetails?.roster && pkgDetails.roster.length > 0);
  const specificFields = getPackageSpecificFields(pkgDetails);
  const hasStructuredDetails = hasRoster || Boolean(pkgDetails?.teamName) || specificFields.length > 0;
  const copyRosterText =
    resolvedPkgType === 'FULL_TEAM_SCRIMMAGE' && (pkgDetails?.teamName || hasRoster)
      ? formatRosterForZaloCopy({
          teamName: pkgDetails?.teamName,
          captainName: registration.fullName,
          phone: registration.phone,
          courseTitle: registration.courseTitle,
          level: registration.experienceLevel,
          preferredTimeSlot: registration.preferredTimeSlot,
          roster: pkgDetails?.roster,
          notes: registration.notes,
        })
      : registration.notes || '';

  const handleCopy = async (text: string, field: 'phone' | 'email' | 'notes' | 'id' | 'transfer' | 'refundAcct') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }
    setCopiedField(field);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || saving) return;

    const trimmedName = form.fullName.trim();
    const trimmedPhone = form.phone.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Vui lòng nhập họ và tên học viên (tối thiểu 2 ký tự).');
      return;
    }
    if (trimmedPhone.length < 3) {
      setErrorMsg('Vui lòng nhập số điện thoại hoặc Zalo liên hệ.');
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave(registration.id, {
        ...form,
        fullName: trimmedName,
        phone: trimmedPhone,
        email: form.email.trim(),
        preferredTimeSlot: form.preferredTimeSlot.trim(),
        notes: form.notes.trim(),
      });
      onModeChange('view');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể lưu thay đổi. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (nextStatus: 'PENDING' | 'CONFIRMED' | 'CANCELLED') => {
    if (!onQuickStatusChange || statusUpdating) return;
    setStatusUpdating(true);
    setErrorMsg(null);
    try {
      await onQuickStatusChange(registration.id, nextStatus);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể cập nhật trạng thái đơn.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleSendCourtGuide = async () => {
    if (sendingGuide || !registration.email?.trim()) return;
    setSendingGuide(true);
    setErrorMsg(null);
    try {
      const res = await trainingService.sendCourtGuide(registration.id, guideForm);
      onNotify?.(`Đã gửi email hướng dẫn đến sân tới ${res.email}`, 4500);
      setGuideOpen(false);
      setGuideForm((p) => ({ ...p, customNote: '' }));
    } catch (err: any) { setErrorMsg(err?.message || 'Không thể gửi email hướng dẫn đến sân.'); }
    finally { setSendingGuide(false); }
  };

  const handleSendFullSlotRejection = async () => {
    if (sendingReject || !registration.email?.trim()) return;
    setSendingReject(true);
    setErrorMsg(null);
    try {
      const res = await trainingService.sendFullSlotRejection(registration.id, rejectForm);
      onStatusSynced?.(registration.id, res.status, res.packageDetails);
      onNotify?.(`Đã gửi mail báo full slot tới ${res.email}`, 4500);
      setRejectOpen(false);
      setRejectForm((p) => ({ ...p, nextAvailableNote: '' }));
    } catch (err: any) { setErrorMsg(err?.message || 'Không thể gửi email báo full slot.'); }
    finally { setSendingReject(false); }
  };

  const handleMarkRefundCompleted = async () => {
    if (sendingReject) return;
    setSendingReject(true);
    try {
      const updated = await trainingService.markRefundCompleted(registration.id);
      onStatusSynced?.(registration.id, updated.status, updated.packageDetails);
      onNotify?.('Đã đánh dấu hoàn tiền thành công & cập nhật Google Sheets.', 4000);
    } catch (err: any) { setErrorMsg(err?.message || 'Không thể cập nhật trạng thái hoàn tiền.'); }
    finally { setSendingReject(false); }
  };

  const selectedStatusMeta =
    STATUS_OPTIONS.find((s) => s.value === form.status) || STATUS_OPTIONS[0];
  const selectedLevelMeta =
    levelOptions.find(
      (opt) => opt.value.toLowerCase() === (form.experienceLevel || '').toLowerCase()
    ) || levelOptions[0];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 animate-in fade-in"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reg-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="dva-glass-modal rounded-3xl bg-[#0B0D12]/90 backdrop-blur-2xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden text-white"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-white/10 space-y-3.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="reg-modal-title"
                  className="font-heading font-black text-lg sm:text-xl text-white leading-tight break-words"
                >
                  {registration.fullName}
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center shrink-0 ${getStatusBadgeClass(
                    registration.status
                  )}`}
                >
                  {registration.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                <button
                  type="button"
                  onClick={() => handleCopy(registration.code || registration.id, 'id')}
                  className="inline-flex items-center gap-1 font-mono text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer"
                  title={`Sao chép mã đơn: ${registration.code || registration.id}`}
                >
                  <Hash className="w-3 h-3 text-slate-500" />
                  <span>{displayCode}</span>
                  {copiedField === 'id' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 text-slate-500" />
                  )}
                </button>
                <span className="text-slate-600">•</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="w-3 h-3 text-slate-500" />
                  <span>Gửi lúc: {formatRegistrationDate(registration.createdAt)}</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Đóng hộp thoại"
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 flex items-center justify-center text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 1-click Mode Switcher */}
          {canEdit && (
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/10 w-full sm:w-fit">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setOpenDropdown(null);
                  onModeChange('view');
                }}
                className={`flex-1 sm:flex-initial h-8 px-3.5 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer border ${
                  effectiveMode === 'view'
                    ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem Chi Tiết</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm(buildInitialForm(registration));
                  setErrorMsg(null);
                  onModeChange('edit');
                }}
                className={`flex-1 sm:flex-initial h-8 px-3.5 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer border ${
                  effectiveMode === 'edit'
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Chỉnh Sửa Thông Tin</span>
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        {effectiveMode === 'view' ? (
          <>
            <div className="flex-1 overflow-y-auto no-scrollbar px-4 sm:px-6 py-4 sm:py-5 space-y-4">
              {errorMsg && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* Card 1: Contact Information */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <User className="w-3.5 h-3.5" />
                  <span>Thông tin liên hệ</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="sm:col-span-2 rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">
                      Họ và tên học viên
                    </div>
                    <div className="text-sm font-bold text-white break-words">
                      {registration.fullName}
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-500" />
                        <span>Số điện thoại / Zalo</span>
                      </div>
                      <div className="font-mono text-xs font-semibold text-white tabular-nums break-all">
                        {registration.phone || 'Chưa cung cấp'}
                      </div>
                    </div>
                    {registration.phone && (
                      <button
                        type="button"
                        onClick={() => handleCopy(registration.phone, 'phone')}
                        className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border shrink-0 transition-colors duration-150 cursor-pointer ${
                          copiedField === 'phone'
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                            : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/12 text-slate-300 hover:text-white'
                        }`}
                        title="Sao chép số điện thoại / Zalo"
                      >
                        {copiedField === 'phone' ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Đã copy</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5 flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-500" />
                        <span>Email</span>
                      </div>
                      <div className="font-mono text-xs text-slate-200 break-all">
                        {registration.email || 'Chưa cung cấp'}
                      </div>
                    </div>
                    {registration.email && (
                      <button
                        type="button"
                        onClick={() => handleCopy(registration.email, 'email')}
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center border shrink-0 transition-colors duration-150 cursor-pointer ${
                          copiedField === 'email'
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                            : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/12 text-slate-400 hover:text-white'
                        }`}
                        title="Sao chép email"
                      >
                        {copiedField === 'email' ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Program & Skill Level */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Chương trình & Trình độ</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="sm:col-span-2 rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">
                        Gói tập / Scrimmage đã đăng ký
                      </div>
                      <div className="text-sm font-bold text-amber-300 break-words">
                        {registration.courseTitle}
                      </div>
                    </div>
                    {matchedCourse && (
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-bold text-orange-300 tabular-nums">
                          {matchedCourse.price.toLocaleString('vi-VN')} đ
                          {matchedCourse.priceUnit ? (
                            <span className="text-slate-400 font-normal">
                              {' '}
                              {matchedCourse.priceUnit}
                            </span>
                          ) : null}
                        </div>
                        {matchedCourse.duration && (
                          <div className="text-[10px] text-slate-400">
                            {matchedCourse.duration}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
                      Cấp độ (Skill Level)
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center ${getLevelBadgeClass(
                        registration.experienceLevel
                      )}`}
                    >
                      {registration.experienceLevel || 'Junior'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-500" />
                      <span>Khung giờ / Lịch tập (Time Slot)</span>
                    </div>
                    <div className="text-xs font-semibold text-white break-words">
                      {registration.preferredTimeSlot || 'Linh hoạt'}
                    </div>
                  </div>

                  <div className="sm:col-span-2 rounded-xl bg-black/20 border border-white/[0.06] px-3.5 py-2.5 flex flex-wrap gap-x-5 gap-y-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Loại gói (Package Type)</div>
                      <div className="text-xs font-semibold text-orange-200">{getPackageTypeLabel(resolvedPkgType)}</div>
                    </div>
                    {matchedCourse?.targetAudience && (
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Hình thức / Đối tượng</div>
                        <div className="text-xs text-slate-200">{matchedCourse.targetAudience}</div>
                      </div>
                    )}
                    {resolvedTransferRef && (
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Mã chuyển khoản (Transfer Reference)</div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-amber-300">{resolvedTransferRef}</span>
                          <button type="button" onClick={() => handleCopy(resolvedTransferRef, 'transfer')} className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-slate-300 cursor-pointer inline-flex items-center" title="Sao chép mã chuyển khoản">
                            {copiedField === 'transfer' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 3: Structured Package Details, Team Roster & Notes */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    {resolvedPkgType === 'FULL_TEAM_SCRIMMAGE' ? (
                      <Users className="w-3.5 h-3.5" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                    <span>Ghi chú &amp; Danh sách thành viên đi kèm</span>
                  </div>
                  {copyRosterText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleCopy(copyRosterText, 'notes')}
                      className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border shrink-0 transition-colors duration-150 cursor-pointer ${
                        copiedField === 'notes'
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/12 text-slate-200 hover:text-white'
                      }`}
                    >
                      {copiedField === 'notes' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>
                            {resolvedPkgType === 'FULL_TEAM_SCRIMMAGE' && hasRoster
                              ? 'Copy danh sách đội'
                              : 'Sao chép ghi chú'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {resolvedPkgType === 'FULL_TEAM_SCRIMMAGE' && (pkgDetails?.teamName || hasRoster) && (
                  <div className="space-y-2.5">
                    {pkgDetails?.teamName && (
                      <div className="rounded-xl bg-orange-500/10 border border-orange-500/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-orange-300/80 font-semibold">Tên Team / CLB</div>
                          <div className="text-sm font-extrabold text-amber-300">{pkgDetails.teamName}</div>
                        </div>
                        {hasRoster && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/35 text-white border border-white/15">
                            {pkgDetails.roster!.length} thành viên
                          </span>
                        )}
                      </div>
                    )}
                    {hasRoster && (
                      <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/25">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-white/[0.04] border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                              <th className="py-2 px-3 w-12">STT</th>
                              <th className="py-2 px-3">Họ tên</th>
                              <th className="py-2 px-3 w-28 text-right">Vị trí</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {pkgDetails!.roster!.map((member, idx) => (
                              <tr key={idx} className="hover:bg-white/[0.03]">
                                <td className="py-2 px-3 font-mono text-slate-400">{idx + 1}</td>
                                <td className="py-2 px-3 font-semibold text-white">{member.fullName}</td>
                                <td className="py-2 px-3 text-right">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-400/30">
                                    {member.position || 'Tự do'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {resolvedPkgType !== 'FULL_TEAM_SCRIMMAGE' && specificFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {specificFields.map((field) => (
                      <div key={field.key} className={`${field.fullWidth ? 'sm:col-span-2 ' : ''}rounded-xl bg-black/25 border border-white/[0.08] px-3.5 py-2.5`}>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{field.label}</div>
                        <div className={`mt-0.5 ${field.accent === 'sky' ? 'font-bold text-sky-300' : field.accent === 'amber' ? 'font-bold text-amber-300' : 'font-semibold text-slate-200'}`}>
                          {field.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Free-text Notes */}
                {registration.notes && registration.notes.trim().length > 0 ? (
                  <div className="rounded-xl bg-black/25 border border-white/[0.08] p-3.5 text-xs sm:text-[13px] text-slate-100 leading-relaxed whitespace-pre-wrap break-words select-text">
                    {registration.notes}
                  </div>
                ) : !hasStructuredDetails ? (
                  <div className="rounded-xl bg-black/15 border border-dashed border-white/10 p-3.5 text-xs italic text-slate-500">
                    Không có ghi chú hoặc danh sách thành viên đi kèm.
                  </div>
                ) : null}
              </div>

              {pkgDetails?.refund && pkgDetails.refund.status !== 'ELIGIBLE' && (() => {
                const rf = pkgDetails.refund!, done = rf.status === 'COMPLETED';
                const qr = rf.bankCode && rf.accountNumber ? buildRefundVietQrUrl(rf.bankCode, rf.accountNumber, pkgDetails.amount ?? matchedCourse?.price ?? 0, displayCode, rf.accountHolder || registration.fullName) : '';
                return (
                  <div className="rounded-2xl bg-white/[0.03] border border-amber-400/35 p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2"><span className="font-bold uppercase tracking-wider text-[11px] text-amber-300">Thông Tin Hoàn Tiền</span><span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${done ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40' : 'bg-amber-500/15 text-amber-300 border-amber-400/40'}`}>{done ? 'Đã hoàn tiền' : 'Chờ hoàn tiền'}</span></div>
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_132px] gap-3 items-center">
                      <div className="space-y-1.5">
                        <div><span className="text-slate-400">Ngân hàng:</span> <strong className="text-white">{rf.bankName} ({rf.bankCode})</strong></div>
                        <div className="flex items-center gap-2"><span className="text-slate-400">Số TK:</span> <strong className="font-mono text-amber-300">{rf.accountNumber}</strong>{rf.accountNumber && <button type="button" onClick={() => handleCopy(rf.accountNumber!, 'refundAcct')} className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/15 text-[10px] text-slate-200 cursor-pointer">{copiedField === 'refundAcct' ? 'Đã copy' : 'Copy STK'}</button>}</div>
                        <div><span className="text-slate-400">Chủ TK:</span> <strong className="text-white">{rf.accountHolder}</strong></div>
                        {!done && <button type="button" disabled={sendingReject} onClick={handleMarkRefundCompleted} className="mt-1.5 h-8 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><CheckCircle2 className="w-3.5 h-3.5" />Xác nhận đã chuyển khoản hoàn tiền</button>}
                      </div>
                      {qr && <img src={qr} alt="VietQR Hoàn Tiền" className="w-32 h-32 rounded-xl bg-white p-1.5 object-contain mx-auto" />}
                    </div>
                  </div>
                );
              })()}

              {guideOpen && (
                <div className="rounded-2xl bg-[#101624] border border-emerald-500/35 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Gửi Mail Hướng Dẫn → <span className="font-mono text-white">{registration.email}</span></span>
                    </div>
                    <select aria-label="Chọn Venue / Sân thi đấu" value={selectedVenueId} onChange={(e) => { const v = venueOptions.find((o) => o.id === e.target.value); setSelectedVenueId(e.target.value); if (v) setGuideForm((f) => ({ ...f, ...v })); }} className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-emerald-400/35 text-emerald-100 text-[11px] font-semibold cursor-pointer max-w-full">
                      {venueOptions.map((v) => <option key={v.id} value={v.id} className="bg-[#0B0D12] text-white">{v.courtName}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-3 rounded-xl bg-black/30 border border-white/10 p-2.5">
                    <img src={guideForm.gateImageUrl || DEFAULT_GATE_IMAGE} alt="Ảnh cổng sân" className="w-20 h-14 rounded-lg object-cover border border-white/15 shrink-0" />
                    <div className="min-w-0 text-[11px] space-y-0.5">
                      <div className="font-bold text-white truncate">{guideForm.courtName}</div>
                      <div className="text-slate-400 truncate">{guideForm.courtAddress}</div>
                      <div className="text-emerald-300/90 text-[10px]">Ảnh cổng sân &amp; nhắc đến trước 15 phút sẽ được đính kèm trong email</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {([['courtName', 'Tên sân', ''], ['courtAddress', 'Địa chỉ sân', ''], ['mapsUrl', 'Link Google Maps', 'sm:col-span-2 font-mono'], ['customNote', 'Ghi chú thêm cho đội (tùy chọn)...', 'sm:col-span-2']] as const).map(([k, ph, cls]) => (
                      <input key={k} type={k === 'mapsUrl' ? 'url' : 'text'} value={guideForm[k]} onChange={(e) => setGuideForm((f) => ({ ...f, [k]: e.target.value }))} placeholder={ph} className={`${cls} w-full px-3 py-2 rounded-xl bg-black/40 border border-white/12 text-white text-xs`} />
                    ))}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" disabled={sendingGuide} onClick={() => setGuideOpen(false)} className="h-8 px-3 rounded-full bg-white/[0.06] text-slate-300 text-xs font-semibold cursor-pointer">Hủy</button>
                    <button type="button" disabled={sendingGuide} onClick={handleSendCourtGuide} className="h-8 px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                      {sendingGuide ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{sendingGuide ? 'Đang gửi...' : 'Xác nhận gửi Email'}</span>
                    </button>
                  </div>
                </div>
              )}

              {rejectOpen && (
                <div className="rounded-2xl bg-[#191118] border border-rose-500/40 p-4 space-y-3 text-xs">
                  <div className="font-bold text-rose-300 flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Báo Full Slot / Từ Chối → <span className="font-mono text-white">{registration.email}</span></span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {([['REFUND', 'Hoàn tiền 100% (Đã CK)'], ['ROLLOVER', 'Bảo lưu sang buổi sau'], ['NOT_PAID', 'Chưa chuyển khoản']] as const).map(([val, lbl]) => (
                      <button key={val} type="button" onClick={() => setRejectForm((f) => ({ ...f, resolutionType: val }))} className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${rejectForm.resolutionType === val ? 'bg-rose-500/20 border-rose-400 text-rose-100' : 'bg-black/35 border-white/10 text-slate-300 hover:bg-white/[0.06]'}`}>
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <input type="text" value={rejectForm.nextAvailableNote} onChange={(e) => setRejectForm((f) => ({ ...f, nextAvailableNote: e.target.value }))} placeholder="Ghi chú / Gợi ý buổi trống kế tiếp (VD: Thứ 4 tuần sau 19:00 – 21:30)" className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/12 text-white text-xs" />
                  <input type="url" value={rejectForm.memberRegisterUrl} onChange={(e) => setRejectForm((f) => ({ ...f, memberRegisterUrl: e.target.value }))} placeholder="Link trang đăng ký Member" className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/12 text-slate-200 font-mono text-[11px]" />
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" disabled={sendingReject} onClick={() => setRejectOpen(false)} className="h-8 px-3 rounded-full bg-white/[0.06] text-slate-300 text-xs font-semibold cursor-pointer">Hủy</button>
                    <button type="button" disabled={sendingReject} onClick={handleSendFullSlotRejection} className="h-8 px-4 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                      {sendingReject ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{sendingReject ? 'Đang gửi...' : 'Gửi Mail Thông Báo Từ Chối'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer (View Mode) */}
            {(() => {
              const isGroupOrTeamPackage = resolvedPkgType === 'FULL_TEAM_SCRIMMAGE' || resolvedPkgType === 'GROUP_TRAINING';
              const showRejectBtn = registration.status !== 'CANCELLED';
              const showEmailBtn = isGroupOrTeamPackage || Boolean(canEdit && onOpenGuestSessionEmail);
              const rightBtnCount = Number(showRejectBtn) + Number(showEmailBtn) + Number(canEdit);
              return (
                <div className="px-4 sm:px-6 py-3.5 border-t border-white/[0.08] shrink-0 bg-white/[0.02] space-y-2.5">
                  {canEdit && onQuickStatusChange && registration.status === 'PENDING' && (
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                      <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">Xử lý nhanh:</span>
                      <div className="flex items-center gap-2">
                        <button type="button" disabled={statusUpdating} onClick={() => handleQuickStatus('CONFIRMED')} className="h-8 px-3.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50">
                          <CheckCircle2 className="w-3.5 h-3.5" />Xác nhận
                        </button>
                        <button type="button" disabled={statusUpdating} onClick={() => handleQuickStatus('CANCELLED')} className="h-8 px-3.5 rounded-full bg-rose-500/12 hover:bg-rose-500/22 border border-rose-400/35 text-rose-200 text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50">
                          <XCircle className="w-3.5 h-3.5" />Hủy đơn
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <button type="button" onClick={onClose} className="w-full sm:w-auto h-10 px-4 rounded-full border border-white/12 bg-white/[0.05] hover:bg-white/[0.11] text-slate-300 hover:text-white text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] whitespace-nowrap transition-colors cursor-pointer">
                      Đóng
                    </button>
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                      {showRejectBtn && (
                        <button type="button" disabled={!registration.email?.trim()} title={!registration.email?.trim() ? 'Khách chưa nhập email' : `Gửi mail báo full slot tới ${registration.email}`} onClick={() => { setGuideOpen(false); setRejectOpen((v) => !v); }} className="h-10 px-3.5 rounded-full border border-rose-400/35 bg-rose-500/12 hover:bg-rose-500/22 text-rose-200 text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed">
                          <XCircle className="w-3.5 h-3.5 shrink-0" />Báo Full Slot
                        </button>
                      )}
                      {isGroupOrTeamPackage ? (
                        <button type="button" disabled={!registration.email?.trim()} title={!registration.email?.trim() ? 'Khách chưa nhập email' : `Gửi hướng dẫn đến sân tới ${registration.email}`} onClick={() => { setRejectOpen(false); setGuideOpen((v) => !v); }} className="h-10 px-4 rounded-full border border-emerald-400/45 bg-emerald-500/18 hover:bg-emerald-500/28 text-emerald-100 text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_6px_18px_rgba(16,185,129,0.2)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed">
                          <Send className="w-3.5 h-3.5 shrink-0" />Gửi Mail Hướng Dẫn
                        </button>
                      ) : canEdit && onOpenGuestSessionEmail ? (
                        <button type="button" onClick={() => onOpenGuestSessionEmail(registration)} className="h-10 px-4 rounded-full border border-violet-400/45 bg-violet-500/18 hover:bg-violet-500/28 text-violet-100 text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_6px_18px_rgba(139,92,246,0.22)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />Gửi Thông Tin Session
                        </button>
                      ) : null}
                      {canEdit && (
                        <button type="button" onClick={() => { setForm(buildInitialForm(registration)); setErrorMsg(null); onModeChange('edit'); }} className={`${rightBtnCount === 3 ? 'col-span-2 sm:col-span-1 ' : ''}h-10 px-4 rounded-full bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F97316] hover:brightness-110 border border-orange-300/25 text-white text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_22px_rgba(249,115,22,0.32)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer`}>
                          <Pencil className="w-3.5 h-3.5 shrink-0" />Chỉnh Sửa
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto no-scrollbar px-4 sm:px-6 py-4 sm:py-5 space-y-4 text-xs">
              {registration.status === 'CONFIRMED' && (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2.5 text-[11px] text-amber-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Quyền <strong>SUPERADMIN</strong>: Bạn đang chỉnh sửa trực tiếp đơn đã xác nhận (<strong>CONFIRMED</strong>). Thay đổi sẽ được lưu ngay vào hệ thống.
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Họ và tên học viên <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  placeholder="VD: Nguyen Duc Hoang (Sam)"
                  className="w-full px-3.5 py-2.5 dva-glass-input font-semibold"
                />
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Số điện thoại / Zalo <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="VD: 0912345678"
                    className="w-full px-3.5 py-2.5 dva-glass-input font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1.5">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="VD: trainee@email.com"
                    className="w-full px-3.5 py-2.5 dva-glass-input font-mono"
                  />
                </div>
              </div>

              {/* Program / Course Custom Glass Dropdown */}
              <div ref={courseDropdownRef} className="relative">
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Chương trình / Gói tập
                </label>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={openDropdown === 'course'}
                  onClick={() =>
                    setOpenDropdown((prev) => (prev === 'course' ? null : 'course'))
                  }
                  className="w-full px-3.5 py-2.5 dva-glass-input flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="truncate font-semibold text-amber-300">
                    {selectedCourseOption?.title || form.courseTitle || 'Chọn gói tập / Scrimmage'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                      openDropdown === 'course' ? 'rotate-180 text-orange-400' : ''
                    }`}
                  />
                </button>

                {openDropdown === 'course' && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1.5 z-50 p-1.5 rounded-2xl bg-[#0E1118]/98 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-h-60 overflow-y-auto no-scrollbar space-y-0.5"
                  >
                    {!selectedCourseOption && form.courseTitle && (
                      <button
                        type="button"
                        role="option"
                        aria-selected={true}
                        onClick={() => setOpenDropdown(null)}
                        className="w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 text-left bg-orange-500/20 text-orange-200 border border-orange-500/40 cursor-pointer"
                      >
                        <span className="truncate">{form.courseTitle} (Hiện tại)</span>
                        <Check className="w-3.5 h-3.5 shrink-0 text-orange-300" />
                      </button>
                    )}
                    {courses.map((course) => {
                      const active = course.id === form.courseId;
                      return (
                        <button
                          key={course.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              courseId: course.id,
                              courseTitle: course.title,
                            }));
                            setOpenDropdown(null);
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-colors duration-150 border ${
                            active
                              ? 'bg-orange-500/20 text-orange-200 border-orange-500/40 font-semibold'
                              : 'text-slate-200 hover:bg-white/[0.07] border-transparent'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{course.title}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                              <span>{course.level}</span>
                              <span>•</span>
                              <span className="font-mono tabular-nums text-orange-300/90">
                                {course.price.toLocaleString('vi-VN')} đ
                              </span>
                              {course.isActive === false && (
                                <span className="text-amber-300">(Hidden)</span>
                              )}
                            </div>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 shrink-0 text-orange-300" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Skill Level & Status Custom Glass Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div ref={levelDropdownRef} className="relative">
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Trình độ (Skill Level)
                  </label>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={openDropdown === 'level'}
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'level' ? null : 'level'))
                    }
                    className="w-full px-3.5 py-2.5 dva-glass-input flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="truncate font-semibold text-white">
                      {selectedLevelMeta.value}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                        openDropdown === 'level' ? 'rotate-180 text-orange-400' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'level' && (
                    <div
                      role="listbox"
                      className="absolute left-0 right-0 top-full mt-1.5 z-50 p-1.5 rounded-2xl bg-[#0E1118]/98 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-0.5"
                    >
                      {levelOptions.map((opt) => {
                        const active =
                          opt.value.toLowerCase() === (form.experienceLevel || '').toLowerCase();
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setForm((prev) => ({ ...prev, experienceLevel: opt.value }));
                              setOpenDropdown(null);
                            }}
                            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-colors duration-150 border ${
                              active
                                ? 'bg-orange-500/20 text-orange-200 border-orange-500/40 font-semibold'
                                : 'text-slate-200 hover:bg-white/[0.07] border-transparent'
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0 text-orange-300" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div ref={statusDropdownRef} className="relative">
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Trạng thái đơn
                  </label>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={openDropdown === 'status'}
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'status' ? null : 'status'))
                    }
                    className="w-full px-3.5 py-2.5 dva-glass-input flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 truncate font-semibold text-white">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${selectedStatusMeta.dotClass}`}
                      />
                      <span className="truncate">{selectedStatusMeta.value}</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                        openDropdown === 'status' ? 'rotate-180 text-orange-400' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'status' && (
                    <div
                      role="listbox"
                      className="absolute left-0 right-0 top-full mt-1.5 z-50 p-1.5 rounded-2xl bg-[#0E1118]/98 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-0.5"
                    >
                      {STATUS_OPTIONS.map((opt) => {
                        const active = opt.value === form.status;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setForm((prev) => ({ ...prev, status: opt.value }));
                              setOpenDropdown(null);
                            }}
                            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-colors duration-150 border ${
                              active
                                ? 'bg-orange-500/20 text-orange-200 border-orange-500/40 font-semibold'
                                : 'text-slate-200 hover:bg-white/[0.07] border-transparent'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`} />
                              <span className="truncate">{opt.label}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0 text-orange-300" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Preferred Time Slot */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Khung giờ tập (Time Slot)
                </label>
                <input
                  type="text"
                  value={form.preferredTimeSlot}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, preferredTimeSlot: e.target.value }))
                  }
                  placeholder="VD: Tối Thứ 2 & Thứ 5 (19:00 - 21:30)"
                  className="w-full px-3.5 py-2.5 dva-glass-input"
                />
              </div>

              {/* Notes & Team Roster */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-slate-300 font-semibold">
                    Ghi chú & Danh sách thành viên nhóm (Notes)
                  </label>
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {form.notes.length}/3000
                  </span>
                </div>
                <textarea
                  rows={5}
                  maxLength={3000}
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Nhập danh sách thành viên nhóm, vị trí thi đấu hoặc ghi chú đặc biệt..."
                  className="w-full px-3.5 py-2.5 dva-glass-input leading-relaxed resize-y"
                />
              </div>
            </div>

            {/* Footer (Edit Mode) */}
            <div className="px-4 sm:px-6 py-4 border-t border-white/10 flex flex-wrap items-center justify-end gap-2.5 shrink-0 bg-white/[0.02]">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setForm(buildInitialForm(registration));
                  setErrorMsg(null);
                  setOpenDropdown(null);
                  onModeChange('view');
                }}
                className="h-9 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-300 hover:text-white text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-full bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F97316] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_24px_rgba(249,115,22,0.38)] transition-colors duration-150 cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{saving ? 'Đang lưu...' : 'Lưu Thay Đổi'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
