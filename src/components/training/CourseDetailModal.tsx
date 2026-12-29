import React, { useEffect, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  Target,
  CheckCircle2,
  Award,
  Compass,
  ArrowRight,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { TrainingCourse } from '../../types';
import { formatFullTeamLevelLine, getFullTeamSchedulesByLevel, isScrimmagePackageType, parseCourseSchedules, resolveTrainingPackageType } from '../../shared/trainingPackages';
import { localizeCourseForDisplay, localizeScheduleText, TrainingLang } from '../../shared/trainingI18n';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';
import { useSystemStatus } from '../../context/SystemStatusContext';
import { ShareButton } from '../common/ShareButton';

const CoachAvatar: React.FC<{ name: string; url?: string; size: 'md' | 'lg' }> = ({ name, url, size }) => {
  const dim = size === 'lg' ? 'w-12 h-12 text-sm' : 'w-10 h-10 text-xs';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const init = parts.length >= 2 ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase() || 'DV';
  return url
    ? <img src={optimizeCloudinaryUrl(url, 144)} alt={name} className={`${dim} rounded-full object-cover object-top bg-gradient-to-b from-[#252E42] to-[#111622] border border-amber-400/50 shrink-0`} />
    : <div className={`${dim} rounded-full bg-gradient-to-br from-orange-500/30 to-amber-500/15 border border-orange-400/45 flex items-center justify-center text-amber-200 font-black shrink-0`}>{init}</div>;
};

interface CourseDetailModalProps {
  course: TrainingCourse | null;
  isOpen: boolean;
  lang?: TrainingLang;
  onClose: () => void;
  onEnroll: (course: TrainingCourse) => void;
  getPriceUnitLabel: (course: TrainingCourse) => string;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  course,
  isOpen,
  lang = 'en',
  onClose,
  onEnroll,
  getPriceUnitLabel,
}) => {
  const { commercePaused } = useSystemStatus();
  const isVi = lang === 'vi';
  const tr = (vi: string, en: string) => (isVi ? vi : en);
  const modalBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    modalBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, course?.id, onClose]);

  if (!isOpen || !course) return null;

  const displayCourse = localizeCourseForDisplay(course, lang);
  const shareUrl = `${window.location.origin}/services/training-scrimmage?courseId=${encodeURIComponent(course.id)}&lang=${lang}`;

  // Tách danh sách quyền lợi theo từng dòng (newline), loại bỏ dòng trống
  const rawBenefits = Array.isArray(displayCourse.benefits)
    ? displayCourse.benefits
    : typeof displayCourse.benefits === 'string'
      ? [displayCourse.benefits]
      : [];
  const inclusionItems = rawBenefits
    .flatMap((item) => String(item || '').split('\n'))
    .map((line) => line.trim())
    .filter(Boolean);

  const enrolledCount = Math.max(0, Number(course.enrolledSlots || 0));
  const maxSlots = Math.max(0, Number(course.maxSlots || 0));
  const remainingSlots = maxSlots > 0 ? Math.max(0, maxSlots - enrolledCount) : 0;
  const fillPercent =
    maxSlots > 0 ? Math.min(100, Math.round((enrolledCount / maxSlots) * 100)) : 0;

  const isScrimmage = isScrimmagePackageType(resolveTrainingPackageType(course));
  const scheduleRows = parseCourseSchedules(course)
    .flatMap((s) => (/\)\s*,/.test(s) ? s.split(/\)\s*,\s*/).map((p, i, arr) => (i < arr.length - 1 ? `${p})` : p)) : [s]))
    .map((raw) => {
      const clean = raw.replace(/^[•·,\s]+|[•·,\s]+$/g, '');
      const m = clean.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      return m
        ? { day: localizeScheduleText(m[1].trim(), lang), time: m[2].replace(/\s*[-–—]\s*/g, ' – ').trim() }
        : { day: localizeScheduleText(clean, lang), time: '' };
    })
    .filter((r) => r.day);
  const hasTimedSchedule = scheduleRows.some((r) => r.time);
  const rawDur = (displayCourse.duration || '').trim();
  const durM = rawDur.match(/^(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(hours?|hrs?|h|tiếng|giờ|mins?|minutes?|phút|tuần|weeks?|tháng|months?|năm|years?)\b(.*)$/i);
  const durIsTime = Boolean(durM && /^(hours?|hrs?|h|tiếng|giờ|mins?|minutes?|phút)$/i.test(durM[2]));
  const durHero = durM
    ? `${durM[1].replace(/\s*[-–]\s*/, '–')}${
        /^(hours?|hrs?|h|tiếng|giờ)$/i.test(durM[2])
          ? 'h'
          : /^(mins?|minutes?|phút)$/i.test(durM[2])
            ? 'm'
            : ` ${durM[2]}`
      }`
    : displayCourse.duration;
  const durTail = (durM?.[3] || '').replace(/^[\s\-–—•·,(]+/, '').replace(/^of\s+/i, '').replace(/[)\s]+$/, '').trim();
  const durNote = isVi
    ? 'Sân thảm tiêu chuẩn trong nhà'
    : durTail
      ? `${durTail[0].toUpperCase()}${durTail.slice(1)}`
      : 'Standard Indoor Court';
  const lowSpots = remainingSlots <= 3;
  const assignedCoaches = displayCourse.coaches?.length
    ? displayCourse.coaches.slice(0, 3)
    : displayCourse.coachName ? [{ id: 'legacy', name: displayCourse.coachName, role: displayCourse.coachTitle || '', avatarUrl: undefined }] : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 animate-in fade-in"
      onClick={onClose}
    >
      {/* Spatial Glassmorphism Modal with Flex Scroll Body + Fixed Safe-Area Footer */}
      <div
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col dva-glass-modal overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Scrollable Top + Body */}
        <div ref={modalBodyRef} className="flex-1 overflow-y-auto overscroll-contain no-scrollbar">
          {/* 1. HERO HEADER */}
          <div className="relative bg-white/[0.03] p-5 sm:p-7 border-b border-white/10">
            {/* Top Row: Badges (Left) + Actions (Right) */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-2">
                {displayCourse.level && (
                  <span className="px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider bg-orange-500/15 text-orange-300 border border-orange-500/35 shadow-sm">
                    {displayCourse.level}
                  </span>
                )}
                {displayCourse.tag && (
                  <span className="px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-200 border border-amber-500/35 shadow-sm">
                    {displayCourse.tag}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ShareButton
                  url={shareUrl}
                  title={displayCourse.title}
                  text={displayCourse.description}
                  className="bg-white/[0.05] hover:bg-white/[0.12] border-white/15 text-slate-200 hover:text-white"
                />
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={tr('Đóng chi tiết gói tập', 'Close course details')}
                  className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Course Title */}
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
              {displayCourse.title}
            </h2>

            {/* Target Audience */}
            {displayCourse.targetAudience && (
              <div className="mt-2.5 flex items-start sm:items-center gap-2 text-xs sm:text-sm text-slate-300">
                <Target className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" />
                <span className="leading-relaxed">
                  <strong className="text-slate-200 font-semibold">{tr('Đối tượng phù hợp:', 'Target Audience:')}</strong> {displayCourse.targetAudience}
                </span>
              </div>
            )}
          </div>

          {/* BODY CONTENT */}
          <div className="p-5 sm:p-7 space-y-6">
            {/* 2. QUICK STATS GRID */}
            <div className="grid grid-cols-2 md:grid-cols-[1.35fr_0.85fr_1fr] gap-3">
              {/* Card 1: Schedule */}
              {course.schedule && (
                <div className="col-span-2 md:col-span-1 bg-white/[0.035] rounded-2xl border border-white/10 p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <Calendar className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>{tr('Lịch sinh hoạt', 'Schedule')}</span>
                  </div>
                  {resolveTrainingPackageType(course) === 'FULL_TEAM_SCRIMMAGE' ? (
                    <div className="space-y-1.5">
                      {(['Senior', 'Junior'] as const).map((lvl) => (
                        <div key={lvl} className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5 text-[11px] leading-snug">
                          <span className={`font-bold mr-1.5 ${lvl === 'Senior' ? 'text-amber-300' : 'text-sky-300'}`}>{lvl}:</span>
                          <span className="text-slate-200 tabular-nums">{localizeScheduleText(formatFullTeamLevelLine(getFullTeamSchedulesByLevel(course, lvl)), lang)}</span>
                        </div>
                      ))}
                    </div>
                  ) : hasTimedSchedule ? (
                    <div className="space-y-1.5">
                      {scheduleRows.map((row, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5">
                          <span className="text-xs font-semibold text-slate-200 truncate">{row.day}</span>
                          {row.time && <span className="tabular-nums whitespace-nowrap text-xs font-medium text-amber-300/90">{row.time}</span>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm font-bold text-white leading-snug">
                      {scheduleRows.map((r) => r.day).join(' • ') || displayCourse.schedule.replace(/[•·,\s]+$/, '')}
                    </p>
                  )}
                </div>
              )}

              {/* Card 2: Duration */}
              {course.duration && (
                <div className="bg-white/[0.035] rounded-2xl border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                    <Clock className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>{tr('Thời lượng', 'Duration')}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-2xl font-bold text-white tabular-nums tracking-tight leading-none">{durHero}</span>
                    {durIsTime && <span className="text-xs text-slate-400 whitespace-nowrap">{tr('/ buổi', '/ session')}</span>}
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5 text-xs text-slate-300 truncate" title={durNote}>
                    {durNote}
                  </div>
                </div>
              )}

              {/* Card 3: Max Slots & Registered */}
              {maxSlots > 0 && (
                <div className="bg-white/[0.035] rounded-2xl border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                      <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{tr('Số chỗ', 'Slots')}</span>
                    </div>
                    <span className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${lowSpots ? 'bg-amber-500/15 text-amber-300 border-amber-500/35' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'}`}>
                      {isVi ? `Còn ${remainingSlots} chỗ` : `${remainingSlots} spots left`}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-white tabular-nums tracking-tight leading-none">{enrolledCount}</span>
                    <span className="text-sm font-normal text-slate-400 tabular-nums whitespace-nowrap">/ {maxSlots} {tr('người', 'players')}</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-500 ${lowSpots ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-gradient-to-r from-cyan-400 to-emerald-400'}`} style={{ width: `${fillPercent}%` }} />
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 tabular-nums">{isVi ? `Đã đăng ký ${fillPercent}%` : `${fillPercent}% filled`}</div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. COACH SPOTLIGHT CARD (1–3 Coaching Staff with Real Avatars) */}
            {assignedCoaches.length === 1 && (
              <div className="bg-white/[0.035] rounded-2xl border border-white/10 p-4 flex items-center gap-3.5">
                <CoachAvatar name={assignedCoaches[0].name} url={assignedCoaches[0].avatarUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{tr('HLV / Điều phối phụ trách', 'Coach In Charge')}</span>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="font-heading font-extrabold text-sm sm:text-base text-white">{assignedCoaches[0].name}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">{tr('HLV CHÍNH THỨC', 'VERIFIED COACH')}</span>
                  </div>
                  {assignedCoaches[0].role && <p className="text-xs text-slate-400 font-medium mt-0.5">{assignedCoaches[0].role}</p>}
                </div>
              </div>
            )}
            {assignedCoaches.length >= 2 && (
              <div className="bg-white/[0.035] rounded-2xl border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-orange-400" />{tr('Ban huấn luyện phụ trách', 'Coaching Staff In Charge')}</span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">{assignedCoaches.length} {tr('HLV CHÍNH THỨC', 'VERIFIED COACHES')}</span>
                </div>
                <div className={`grid grid-cols-1 ${assignedCoaches.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5`}>
                  {assignedCoaches.map((c) => (
                    <div key={c.id} className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5 flex items-center gap-2.5 min-w-0">
                      <CoachAvatar name={c.name} url={c.avatarUrl} size="md" />
                      <div className="min-w-0">
                        <div className="font-heading font-bold text-xs sm:text-sm text-white truncate">{c.name}</div>
                        {c.role && <div className="text-[11px] text-slate-400 truncate">{c.role}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. PROGRAM OVERVIEW */}
            {displayCourse.description && (
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{tr('Tổng quan gói tập', 'Program Overview')}</span>
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-white/[0.035] p-4 rounded-2xl border border-white/10">
                  {displayCourse.description}
                </p>
              </div>
            )}

            {/* 5. PACKAGE INCLUSIONS */}
            {inclusionItems.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                  <span>{tr('Quyền lợi bao gồm', 'Package Inclusions')}</span>
                </h4>
                <ul className="space-y-2">
                  {inclusionItems.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.035] hover:bg-white/[0.06] border border-white/10 transition-colors text-xs sm:text-sm text-slate-200 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* 6. STICKY BOTTOM ACTION BAR (Never clipped on laptop or iOS Safari; no nested blur) */}
        <div className="shrink-0 bg-[#0B0D12]/95 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              {isScrimmage ? tr('Phí Tham Gia Buổi Đấu', 'Session Fee') : tr('Học Phí Khóa Tập', 'Tuition Fee')}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-heading text-2xl sm:text-3xl font-black text-amber-400 font-sans tabular-nums tracking-tight">
                {new Intl.NumberFormat('en-US').format(course.price)}
              </span>
              <span className="text-base font-bold text-amber-400">VND</span>
            </div>
            <span className="text-xs text-slate-400 font-medium block mt-0.5">
              {tr('Đơn vị tính:', 'Billing Unit:')} {getPriceUnitLabel(course)}
            </span>
          </div>

          {commercePaused && Number(course.price || 0) > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-2 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold">
                {tr('Đang bảo trì · Tạm dừng đăng ký', 'Maintenance · Registration Paused')}
              </span>
              <a
                href="https://zalo.me/0768299329"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-extrabold text-xs transition-all"
              >
                Zalo 0768 299 329
              </a>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onEnroll(course)}
              className="w-full sm:w-auto px-7 py-3.5 rounded-full font-black text-xs sm:text-sm text-white bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_28px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isScrimmage ? tr('Đặt Chỗ Ngay', 'Book Now') : tr('Đăng Ký Ngay', 'Enroll Now')}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
