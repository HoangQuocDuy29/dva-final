import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Users,
  CheckCircle2,
  X,
  ShieldCheck,
  ChevronRight,
  Eye,
  AlertCircle,
} from 'lucide-react';
import { TrainingCourse, CoachProfile } from '../types';
import { deriveDefaultUsavRangeForLevel } from '../shared/skillRanks';
import {
  formatCourseScheduleSummary,
  formatFullTeamLevelLine,
  formatTrainingTransferContent,
  getFullTeamSchedulesByLevel,
  isJuniorOpenScrimmageCourse,
  isScrimmagePackageType,
  isSeniorOpenScrimmageCourse,
  resolveTrainingPackageCode,
  resolveTrainingPackageType,
} from '../shared/trainingPackages';
import { trainingService, coachService } from '../services/api';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { CourseDetailModal } from '../components/training/CourseDetailModal';
import { RefundRequestModal } from '../components/training/RefundRequestModal';
import { TrainingRegistrationModal } from '../components/training/TrainingRegistrationModal';
import { CommercePauseBanner } from '../components/common/CommercePauseBanner';
import { ConnectionRetryCard } from '../components/common/GlassLoading';
import { useSystemStatus } from '../context/SystemStatusContext';
import { Reveal } from '../components/ui/Reveal';
import { useSafariResumeRefresh } from '../utils/safariLifecycle';

export { resolveTrainingPackageCode, formatTrainingTransferContent };

/** Billing Unit: prioritizes `priceUnit` and normalizes any legacy Vietnamese unit into English. */
const getPriceUnitLabel = (course: TrainingCourse): string => {
  if (course.priceUnit && course.priceUnit.trim()) {
    const raw = course.priceUnit.trim().toLowerCase();
    if (raw.includes('người') && raw.includes('buổi')) return '/ player / session';
    if (raw.includes('buổi')) return '/ player / session';
    if (raw.includes('tháng')) return '/ month';
    if (raw.includes('năm')) return '/ year';
    if (raw.includes('khóa')) return '/ course';
    const unit = course.priceUnit.trim();
    return unit.startsWith('/') ? unit : `/ ${unit}`;
  }
  const title = (course.title || '').toLowerCase();
  const isYearly =
    course.id?.includes('annual') ||
    title.includes('annual') ||
    title.includes('year') ||
    course.price >= 10000000;
  return isYearly ? '/ year' : '/ player / session';
};

/** Normalize legacy Vietnamese titles or fields if returned from older DB records */
const normalizeCoursePublicData = (course: TrainingCourse): TrainingCourse => {
  let title = course.title || '';
  if (title.includes('Học 1-1 với coach kèm từ cơ bản')) {
    title = '1-on-1 Private Coaching & Fundamentals';
  }
  return {
    ...course,
    title,
    priceUnit: getPriceUnitLabel(course),
  };
};

type TrainingLevelFilter = 'ALL' | 'BEGINNER' | 'INTERMEDIATE' | 'SENIOR';

const TRAINING_LEVEL_FILTERS: { id: TrainingLevelFilter; label: string }[] = [
  { id: 'ALL', label: 'All Levels' },
  { id: 'BEGINNER', label: 'Beginner / Fundamentals' },
  { id: 'INTERMEDIATE', label: 'Intermediate' },
  { id: 'SENIOR', label: 'Senior / Advanced & Tactics' },
];

const matchesLevelFilter = (course: TrainingCourse, filter: TrainingLevelFilter): boolean => {
  if (filter === 'ALL') return true;
  const levelStr = `${course.level || ''} ${course.title || ''} ${course.targetAudience || ''}`.toLowerCase();
  if (filter === 'BEGINNER') {
    return (
      levelStr.includes('youth') ||
      levelStr.includes('beginner') ||
      levelStr.includes('fundamental') ||
      levelStr.includes('basic') ||
      (levelStr.includes('open scrimmage') && !levelStr.includes('senior')) ||
      levelStr.includes('all levels') ||
      course.id === 'tc-scrimmage-junior' ||
      course.id === 'tc-group-custom'
    );
  }
  if (filter === 'INTERMEDIATE') {
    return (
      levelStr.includes('junior') ||
      levelStr.includes('intermediate') ||
      levelStr.includes('position') ||
      levelStr.includes('group training') ||
      levelStr.includes('squad package') ||
      course.id === 'tc-scrimmage-pos' ||
      course.id === 'tc-annual-pass' ||
      course.id === 'tc-group-custom'
    );
  }
  if (filter === 'SENIOR') {
    return (
      levelStr.includes('senior') ||
      levelStr.includes('advanced') ||
      levelStr.includes('tactics') ||
      levelStr.includes('vip') ||
      levelStr.includes('1-on-1') ||
      levelStr.includes('mastery') ||
      levelStr.includes('intensive') ||
      course.id === 'tc-scrimmage-care' ||
      course.id === 'tc-annual-pass' ||
      course.id === 'tc-1on1-mastery'
    );
  }
  return true;
};

export const TrainingPage: React.FC = () => {
  const { commercePaused, message: commercePauseMessage } = useSystemStatus();
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialCoursesCache] = useState(() => trainingService.getCachedCourses());
  const [initialCoachesCache] = useState(() => coachService.getCachedCoaches());
  const [courses, setCourses] = useState<TrainingCourse[]>(() =>
    initialCoursesCache
      ? initialCoursesCache.data.filter((c) => c.isActive !== false).map(normalizeCoursePublicData)
      : []
  );
  const [coaches, setCoaches] = useState<CoachProfile[]>(() =>
    initialCoachesCache ? initialCoachesCache.data : []
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !(initialCoursesCache && initialCoachesCache)
  );
  const [detailCourse, setDetailCourse] = useState<TrainingCourse | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<TrainingCourse | null>(null);
  const [levelFilter, setLevelFilter] = useState<TrainingLevelFilter>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialRegNotes, setInitialRegNotes] = useState('');
  const [initialRegSkill, setInitialRegSkill] = useState('');
  const [initialRegLevel, setInitialRegLevel] = useState<'Senior' | 'Junior' | 'Intermediate' | 'Youth' | undefined>(undefined);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Training & Scrimmage | DVA Volleyball';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const [unavailableNotice, setUnavailableNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadTrainingData = useCallback(async (forceRefresh = false, showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    setLoadError(null);
    try {
      const [courseRes, coachRes] = await Promise.all([
        trainingService.getCourses({ forceRefresh }),
        coachService.getCoaches({ forceRefresh }),
      ]);
      const normalizedCourses = Array.isArray(courseRes)
        ? courseRes.filter((c) => c.isActive !== false).map(normalizeCoursePublicData)
        : [];
      setCourses(normalizedCourses);
      setCoaches(Array.isArray(coachRes) ? coachRes : []);
    } catch (err: any) {
      console.error('[TrainingPage] Error loading training data:', err);
      setLoadError(err?.message || 'Không thể tải danh sách khóa học & huấn luyện viên.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const coursesNeedsFetch = !initialCoursesCache || initialCoursesCache.isStale;
    const coachesNeedsFetch = !initialCoachesCache || initialCoachesCache.isStale;
    if (!coursesNeedsFetch && !coachesNeedsFetch) return;
    void loadTrainingData(
      Boolean(initialCoursesCache?.isStale || initialCoachesCache?.isStale),
      !initialCoursesCache || !initialCoachesCache
    );
  }, [initialCoursesCache, initialCoachesCache, loadTrainingData]);

  useSafariResumeRefresh(
    () => void loadTrainingData(true, courses.length === 0),
    { isEmpty: (!isLoading && courses.length === 0) || Boolean(loadError) }
  );

  const keepLangParams = (extra?: Record<string, string>): Record<string, string> => {
    const l = new URLSearchParams(window.location.search).get('lang');
    return l === 'vi' || l === 'en' ? { ...extra, lang: l } : (extra ?? {});
  };

  // Deep Link: ?book=<id|slug>&tier=<70000|150000|300000>&level=<YOUTH|JUNIOR|SENIOR> mở thẳng Form đăng ký; ?courseId=<id> mở CourseDetailModal
  useEffect(() => {
    if (isLoading) return;
    const rawLevelParam = (searchParams.get('level') || '').trim().toUpperCase();
    if (rawLevelParam === 'YOUTH' || rawLevelParam === 'BEGINNER') {
      setLevelFilter('BEGINNER');
      setInitialRegLevel('Youth');
    } else if (rawLevelParam === 'JUNIOR' || rawLevelParam === 'INTERMEDIATE') {
      setLevelFilter('INTERMEDIATE');
      setInitialRegLevel('Intermediate');
    } else if (rawLevelParam === 'SENIOR') {
      setLevelFilter('SENIOR');
      setInitialRegLevel('Senior');
    } else {
      setInitialRegLevel(undefined);
    }

    const matchCourse = (raw: string) => {
      const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const key = raw.trim().toLowerCase();
      return courses.find((c) => c.isActive !== false && (c.id.toLowerCase() === key || slug(c.title) === key));
    };
    const matchByTier = (tierRaw: string | null) => {
      const tier = Number(tierRaw);
      if (!Number.isFinite(tier) || tier <= 0) return undefined;
      const openList = courses.filter((c) => c.isActive !== false && resolveTrainingPackageType(c) === 'OPEN_SCRIMMAGE');
      if (tier <= 100000) {
        return (
          (rawLevelParam === 'SENIOR'
            ? openList.find((c) => isSeniorOpenScrimmageCourse(c))
            : openList.find((c) => isJuniorOpenScrimmageCourse(c))) ||
          openList.find((c) => Number(c.price) <= 100000) ||
          openList[0]
        );
      }
      if (tier <= 200000) {
        return openList.find((c) => Math.abs(Number(c.price) - 150000) <= 40000) || openList[0];
      }
      return (
        openList.find((c) => Math.abs(Number(c.price) - 300000) <= 70000) ||
        [...openList].sort((a, b) => Number(b.price) - Number(a.price))[0]
      );
    };

    const bookTarget = searchParams.get('book') || (searchParams.get('action') === 'book' ? searchParams.get('course') || searchParams.get('courseId') : null);
    const tierParam = searchParams.get('tier');
    if (bookTarget || tierParam) {
      const matched = (bookTarget ? matchCourse(bookTarget) : undefined) || matchByTier(tierParam);
      setDetailCourse(null);
      if (matched) {
        if (commercePaused && Number(matched.price || 0) > 0) {
          setIsModalOpen(false);
          setDetailCourse(matched);
          setUnavailableNotice(commercePauseMessage);
        } else {
          setSelectedCourse((prev) => (prev?.id === matched.id ? prev : matched));
          setIsModalOpen(true);
          setUnavailableNotice(null);
        }
      } else if (!tierParam) {
        setIsModalOpen(false);
        setSearchParams(keepLangParams(), { replace: true });
        setUnavailableNotice('The requested training program or scrimmage session is currently unavailable or inactive.');
      }
      return;
    }
    const targetCourseId = searchParams.get('courseId');
    if (!targetCourseId) {
      setDetailCourse(null);
      return;
    }

    const matchedCourse = matchCourse(targetCourseId);
    if (matchedCourse) {
      setDetailCourse(matchedCourse);
      setUnavailableNotice(null);
    } else {
      setDetailCourse(null);
      setSearchParams(keepLangParams(), { replace: true });
      setUnavailableNotice('The requested training program or scrimmage session is currently unavailable or inactive.');
    }
  }, [isLoading, courses, searchParams, setSearchParams, commercePaused, commercePauseMessage]);

  const handleOpenDetail = (course: TrainingCourse) => {
    setDetailCourse(course);
    setSearchParams(keepLangParams({ courseId: course.id }), { replace: true });
  };

  const handleCloseDetail = () => {
    setDetailCourse(null);
    if (searchParams.has('courseId')) {
      setSearchParams(keepLangParams(), { replace: true });
    }
  };

  const handleEnrollFromDetail = (course: TrainingCourse) => {
    setDetailCourse(null);
    handleOpenRegister(course);
  };

  const handleOpenRegister = (course: TrainingCourse) => {
    if (commercePaused && Number(course.price || 0) > 0) {
      setUnavailableNotice(commercePauseMessage);
      return;
    }
    if (course.isActive === false) {
      setUnavailableNotice('This training course or scrimmage session is currently inactive and not accepting registrations.');
      return;
    }
    setSelectedCourse(course);
    setInitialRegNotes('');
    setInitialRegSkill('');
    setIsModalOpen(true);
    setSearchParams(keepLangParams({ book: course.id }), { replace: true });
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    if (searchParams.has('book') || searchParams.has('action') || searchParams.has('course') || searchParams.has('tier')) {
      setSearchParams(keepLangParams(), { replace: true });
    }
  };

  const handleBookCoach = (coach: CoachProfile) => {
    if (commercePaused) {
      setUnavailableNotice(commercePauseMessage);
      return;
    }
    const privateCourse = courses.find((c) => c.id === 'tc-1on1-mastery') || courses[0];
    if (!privateCourse) return;
    setSelectedCourse({
      ...privateCourse,
      title: `1-on-1 Private Masterclass with Coach ${coach.name}`,
      coachName: coach.name,
      coachTitle: coach.role,
      description: `Intensive 1-on-1 private coaching session directly with ${coach.name} (${coach.role}) on our standard competition Taraflex court.`,
    });
    setInitialRegNotes(`1-on-1 Private Session with Coach: ${coach.name} (${coach.specialty})`);
    setInitialRegSkill(`Intensive 1-on-1 Coaching with ${coach.name}: ${coach.specialty}`);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Page Header */}
        <div className="border-b border-slate-800 pb-8 text-center sm:text-left space-y-3">
          <span className="text-xs font-bold text-red-500 uppercase tracking-widest bg-red-950/60 border border-red-800 px-3 py-1 rounded-full inline-block">
            DVA Scrimmage & Coaching
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-heading tracking-tight">
            Training & Scrimmage
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
            Weekly open scrimmages, structured skill training, and dedicated player support.
          </p>
        </div>

        {/* COMMERCE PAUSE / MAINTENANCE BANNER */}
        <CommercePauseBanner />

        {/* SECTION 1: 6 SCRIMMAGE & TRAINING PACKAGES */}
        <div className="space-y-8">
          {unavailableNotice && (
            <div className="p-4 rounded-2xl bg-amber-950/80 border border-amber-600/50 text-amber-200 text-xs font-medium flex items-center justify-between shadow-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{unavailableNotice}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setUnavailableNotice(null)}
                className="text-amber-400 hover:text-white ml-2 w-9 h-9 inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-orange-400 uppercase tracking-wider">Programs & Passes</span>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-heading mt-1">
                Published Scrimmage & Coaching Packages
              </h2>
            </div>

            {/* Level Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                Filter by Level:
              </span>
              <div className="flex flex-wrap items-center gap-1.5 dva-glass-panel rounded-2xl p-1.5">
                {TRAINING_LEVEL_FILTERS.map((f) => {
                  const active = levelFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLevelFilter(f.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-orange-950/50'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={`skeleton-course-${i}`}
                  className="bg-[#0E1524] rounded-3xl border border-[#1e2738] p-6 sm:p-7 shadow-2xl flex flex-col justify-between animate-pulse min-h-[380px]"
                >
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <div className="h-5 w-20 bg-slate-800 rounded-full" />
                      <div className="h-4 w-28 bg-slate-800 rounded" />
                    </div>
                    <div className="h-7 w-3/4 bg-slate-700/60 rounded mt-3" />
                    <div className="h-4 w-full bg-slate-800/80 rounded" />
                    <div className="h-4 w-2/3 bg-slate-800/80 rounded" />
                    <div className="pt-4 space-y-2">
                      <div className="h-3.5 w-5/6 bg-slate-800/60 rounded" />
                      <div className="h-3.5 w-4/6 bg-slate-800/60 rounded" />
                      <div className="h-3.5 w-3/6 bg-slate-800/60 rounded" />
                    </div>
                  </div>
                  <div className="pt-6 border-t border-slate-800/80 flex items-center justify-between">
                    <div className="h-7 w-28 bg-slate-700/70 rounded" />
                    <div className="h-10 w-28 bg-slate-700/70 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : loadError && courses.length === 0 ? (
            <ConnectionRetryCard
              message={loadError}
              retrying={isLoading}
              onRetry={() => void loadTrainingData(true, true)}
            />
          ) : courses.filter((c) => matchesLevelFilter(c, levelFilter)).length === 0 ? (
            <div className="p-14 dva-glass-panel rounded-3xl border-dashed text-center space-y-2">
              <Calendar className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="font-heading font-bold text-white text-base">No Training Packages Available</h3>
              <p className="text-xs text-slate-400">Training programs and scrimmage schedules for this level will be announced soon by the coaching staff.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {[...courses]
                .filter((c) => matchesLevelFilter(c, levelFilter))
                .sort((a, b) => Number(a.price || 0) - Number(b.price || 0))
                .map((course, idx) => {
                const isPrivate1on1 = course.id === 'tc-1on1-mastery';
                return (
                  <Reveal key={course.id} delay={(idx % 3) * 70} className="h-full">
                  <div
                    className={`dva-glass-card h-full p-6 sm:p-7 shadow-2xl flex flex-col justify-between relative group hover:-translate-y-1 transition-transform duration-300 ${
                      isPrivate1on1 
                        ? 'border-amber-500/60 shadow-amber-950/30 ring-1 ring-amber-500/35' 
                        : 'border-[#1e2738] hover:border-amber-500/50'
                    }`}
                  >
                    <div className="space-y-5">
                      
                      {/* Top Row: Tag + Target Audience */}
                      {(course.tag || course.targetAudience) && (
                        <div className="flex items-start justify-between gap-3">
                          {course.tag ? (
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-sm shrink-0 ${
                              isPrivate1on1
                                ? 'border-amber-500 bg-amber-500 text-black font-extrabold'
                                : 'border-amber-600/70 bg-amber-950/40 text-amber-300'
                            }`}>
                              {course.tag}
                            </span>
                          ) : <span />}
                          {course.targetAudience && (
                            <div className="flex items-center gap-1.5 text-slate-300 text-xs text-right">
                              <Users className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                              <span className="line-clamp-2 text-[11px]">{course.targetAudience}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Package Title & Recommended USAV Skill Rank Badge */}
                      <div className="space-y-2">
                        <h3 className="font-heading font-black text-xl sm:text-2xl text-amber-400 tracking-tight leading-snug">
                          {course.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            to="/information/skill-levels"
                            title="Xem bảng phân cấp trình độ chuẩn USA Volleyball (USAV)"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-950/80 hover:bg-blue-900/80 border border-blue-500/50 text-blue-200 hover:text-white text-[10px] font-black uppercase tracking-wider transition-colors"
                          >
                            <span>🇺🇸</span>
                            <span>USAV: {course.skillRankLabel || deriveDefaultUsavRangeForLevel(course.level)}</span>
                          </Link>
                          {resolveTrainingPackageType(course) === 'FULL_TEAM_SCRIMMAGE' && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold tracking-wide">
                              Giao lưu vui vẻ • Không kèo
                            </span>
                          )}
                          {isSeniorOpenScrimmageCourse(course) && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/35 text-amber-300 text-[10px] font-bold tracking-wide">
                              Luật 5-1 • Kỹ năng ≥ 7/10 • Bước 1 ổn định
                            </span>
                          )}
                          {isJuniorOpenScrimmageCourse(course) && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/35 text-sky-300 text-[10px] font-bold tracking-wide">
                              Cơ bản – Trung bình khá • Giao lưu cọ xát
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-slate-300 leading-relaxed min-h-[44px]">
                        {isSeniorOpenScrimmageCourse(course)
                          ? 'Trận đấu giao lưu vui vẻ nhưng level tốt & nhịp độ cao — yêu cầu nắm vững luật xoay cầu 5-1, kỹ năng đạt từ 7/10 trở lên và tối thiểu bắt bước 1 ổn định.'
                          : course.description}
                      </p>

                      {/* Benefits Section */}
                      {(course.benefits || course.curriculum || []).length > 0 && (
                      <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                        <span className="text-[10px] font-black tracking-wider text-slate-400 uppercase block">
                          PACKAGE INCLUSIONS:
                        </span>
                        <div className="space-y-2">
                          {(course.benefits || course.curriculum || []).map((b, idx) => (
                            <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              <span className="leading-snug">{b}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      )}

                      {/* Assigned Coaching Staff Compact Strip */}
                      {course.coaches && course.coaches.length > 0 && (
                        <div className="flex items-center gap-2.5 pt-2 border-t border-slate-800/70">
                          <div className="flex -space-x-2 shrink-0">
                            {course.coaches.slice(0, 3).map((c) => c.avatarUrl ? (
                              <img key={c.id} src={optimizeCloudinaryUrl(c.avatarUrl, 96)} alt={c.name} className="w-7 h-7 rounded-full object-cover object-top bg-gradient-to-b from-[#252E42] to-[#111622] border border-amber-400/50 ring-2 ring-[#0E1320]" />
                            ) : (
                              <span key={c.id} className="w-7 h-7 rounded-full bg-gradient-to-br from-[#432818] to-[#1B1622] border border-amber-400/45 text-amber-200 text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0E1320]">{c.name.slice(0, 2).toUpperCase()}</span>
                            ))}
                          </div>
                          <span className="text-[11px] text-slate-300 font-medium truncate">
                            {course.coaches.length === 1 ? course.coaches[0].name : `${course.coaches.slice(0, -1).map((c) => c.name).join(', ')} & ${course.coaches[course.coaches.length - 1].name}`}
                          </span>
                        </div>
                      )}

                      {/* Schedule Box */}
                      <div className="bg-[#0B0F19] rounded-2xl p-3.5 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
                        <Calendar className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        {resolveTrainingPackageType(course) === 'FULL_TEAM_SCRIMMAGE' ? (
                          <div className="min-w-0 leading-snug space-y-1 text-[11px]">
                            <div><strong className="text-amber-300">Senior:</strong> {formatFullTeamLevelLine(getFullTeamSchedulesByLevel(course, 'Senior'))}</div>
                            <div><strong className="text-sky-300">Junior:</strong> {formatFullTeamLevelLine(getFullTeamSchedulesByLevel(course, 'Junior'))}</div>
                          </div>
                        ) : (
                          <div className="min-w-0 leading-snug space-y-0.5">
                            {formatCourseScheduleSummary(course.schedule) && (
                              <div className="font-bold text-amber-300">{formatCourseScheduleSummary(course.schedule)}</div>
                            )}
                            <span className="block">{course.schedule}</span>
                          </div>
                        )}
                      </div>

                    </div>

                    {/* Footer: Tuition Fee + View Details action */}
                    <div className="pt-5 mt-6 border-t border-slate-800 space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          <span>{isScrimmagePackageType(resolveTrainingPackageType(course)) ? 'SESSION FEE:' : 'TUITION FEE:'}</span>
                          {course.maxSlots > 0 && (
                            <span className="text-amber-500/90 font-medium normal-case tracking-normal">
                              Max Slots: {course.maxSlots} ({course.enrolledSlots || 0} Registered)
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="font-heading font-black text-2xl sm:text-3xl text-amber-400 tracking-tight font-mono">
                            {new Intl.NumberFormat('en-US').format(course.price)}
                          </span>
                          <span className="text-sm font-bold text-amber-400">VND</span>
                          <span className="text-xs text-slate-400 font-medium">
                            {getPriceUnitLabel(course)}
                          </span>
                        </div>
                        {course.duration && (
                          <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                            Duration: {course.duration}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenDetail(course)}
                        className="w-full py-3 px-4 rounded-xl font-black text-xs text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 shadow-lg shadow-orange-950/40 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>View Details</span>
                      </button>
                    </div>

                  </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 2: DVA ELITE COACHING STAFF (Required: Coach cards with photo, name, experience, height, age, etc.) */}
        <div className="space-y-8 pt-8 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-red-500 uppercase tracking-wider">Faculty & Mentors</span>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-heading mt-1">
                DVA Coaching Team & Mentors
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
                Passionate and experienced club coaches dedicated to building solid fundamentals, on-court confidence, and practical game tactics.
              </p>
            </div>
    
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={`skeleton-coach-${i}`}
                  className="bg-[#121826] rounded-3xl border border-slate-800 p-5 flex flex-col justify-between animate-pulse"
                >
                  <div className="space-y-4">
                    <div className="w-full h-52 rounded-2xl bg-slate-800/60" />
                    <div className="space-y-1.5">
                      <div className="h-5 w-3/4 bg-slate-700/60 rounded" />
                      <div className="h-3.5 w-1/2 bg-slate-800 rounded" />
                    </div>
                    <div className="h-10 w-full bg-slate-800/80 rounded-xl" />
                    <div className="space-y-1 pt-2 border-t border-slate-800/80">
                      <div className="h-3 w-full bg-slate-800/60 rounded" />
                      <div className="h-3 w-4/5 bg-slate-800/60 rounded" />
                    </div>
                  </div>
                  <div className="h-9 w-full bg-slate-800/80 rounded-xl mt-4" />
                </div>
              ))}
            </div>
          ) : coaches.length === 0 ? (
            <div className="p-10 rounded-3xl bg-[#121826] border border-dashed border-slate-800 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-600 mx-auto" />
              <h3 className="font-heading font-bold text-white text-sm">No Coach Profiles Available</h3>
              <p className="text-xs text-slate-400">Coaching staff profiles will be updated shortly.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {coaches.map((coach) => (
                <div
                  key={coach.id}
                  className="dva-glass-card p-5 flex flex-col justify-between shadow-xl group"
                >
                  <div className="space-y-4">
                    
                    {/* Coach Photo */}
                    <div className="w-full h-52 rounded-2xl overflow-hidden bg-[#0c1017] border border-slate-700/60 relative shadow-inner">
                      <img
                        src={optimizeCloudinaryUrl(coach.avatarUrl, 480)}
                        alt={coach.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute bottom-2 left-2 right-2 bg-black/70 backdrop-blur-sm px-2.5 py-1 rounded-xl text-[10px] text-white flex justify-between items-center font-mono">
                        <span>Height: {coach.height}</span>
                        <span>Age: {coach.age} ({coach.bornYear})</span>
                      </div>
                    </div>

                    {/* Coach Name & Role */}
                    <div>
                      <h3 className="font-heading font-black text-lg text-white">
                        {coach.name}
                      </h3>
                      <p className="text-xs text-orange-400 font-semibold mt-0.5">
                        {coach.role}
                      </p>
                    </div>

                    {/* Experience Tag */}
                    <div className="p-2.5 rounded-xl bg-[#0B0F19] border border-slate-800 text-[11px] text-slate-300">
                      <span className="text-slate-500 block text-[10px] font-bold uppercase">Experience</span>
                      <span className="font-semibold">{coach.experience}</span>
                    </div>

                    {/* Specialty */}
                    <div className="text-xs text-slate-300 space-y-1">
                      <span className="text-slate-500 block text-[10px] font-bold uppercase">Specialty</span>
                      <p className="leading-snug text-slate-300">{coach.specialty}</p>
                    </div>

                    {/* Certifications */}
                    {coach.certifications && coach.certifications.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-slate-800/80">
                        <span className="text-[10px] text-slate-500 font-bold uppercase block">Certifications</span>
                        <div className="space-y-1">
                          {coach.certifications.map((c, i) => (
                            <div key={i} className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                              <ShieldCheck className="w-3 h-3 shrink-0" />
                              <span className="line-clamp-1">{c}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Bio snippet */}
                  <p className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400 italic leading-snug line-clamp-3">
                    "{coach.bio}"
                  </p>

                  {/* Direct 1-on-1 VietQR Booking Button for Coach (Hidden while Commerce Pause is active) */}
                  {!commercePaused && (
                    <div className="pt-3 mt-3 border-t border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => handleBookCoach(coach)}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500 hover:to-orange-500 text-amber-300 hover:text-black border border-amber-500/40 hover:border-transparent font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow cursor-pointer group-hover:border-amber-400"
                      >
                        <span>Book 1-on-1 with {coach.name}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* COURSE DETAIL MODAL (Deep Link & Independent Package View) */}
      <CourseDetailModal
        course={detailCourse}
        isOpen={Boolean(detailCourse)}
        onClose={handleCloseDetail}
        onEnroll={handleEnrollFromDetail}
        getPriceUnitLabel={getPriceUnitLabel}
      />

      {/* REGISTRATION & VIETQR PAYMENT MODAL (Package-Specific Forms, No Login Required) */}
      <TrainingRegistrationModal
        course={selectedCourse}
        allCourses={courses}
        isOpen={isModalOpen}
        initialNotes={initialRegNotes}
        initialTargetSkill={initialRegSkill}
        initialLevel={initialRegLevel}
        getPriceUnitLabel={getPriceUnitLabel}
        onClose={handleCloseModal}
      />

      <RefundRequestModal code={searchParams.get('refund')} onClose={() => setSearchParams(keepLangParams(), { replace: true })} />

    </div>
  );
};
