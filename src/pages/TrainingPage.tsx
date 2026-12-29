import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { getInitialLang, parseSupportedLang, setAppLanguage } from '../lib/i18n';
import { deriveDefaultUsavRangeForLevel } from '../shared/skillRanks';
import {
  formatFullTeamLevelLine,
  formatTrainingTransferContent,
  getFullTeamSchedulesByLevel,
  isJuniorOpenScrimmageCourse,
  isScrimmagePackageType,
  isSeniorOpenScrimmageCourse,
  resolveTrainingPackageCode,
  resolveTrainingPackageType,
} from '../shared/trainingPackages';
import {
  formatLocalizedScheduleSummary,
  getLocalizedPriceUnitLabel,
  localizeCoachForDisplay,
  localizeCourseForDisplay,
  localizeScheduleText,
  TrainingLang,
} from '../shared/trainingI18n';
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

/** Normalize legacy Vietnamese titles or fields if returned from older DB records */
const normalizeCoursePublicData = (course: TrainingCourse): TrainingCourse => {
  let title = course.title || '';
  if (title.includes('Học 1-1 với coach kèm từ cơ bản')) {
    title = '1-on-1 Private Coaching & Fundamentals';
  }
  return {
    ...course,
    title,
    priceUnit: getLocalizedPriceUnitLabel(course, 'en'),
  };
};

type TrainingLevelFilter = 'ALL' | 'BEGINNER' | 'INTERMEDIATE' | 'SENIOR';

const TRAINING_LEVEL_FILTERS: { id: TrainingLevelFilter; labelVi: string; labelEn: string }[] = [
  { id: 'ALL', labelVi: 'Tất cả trình độ', labelEn: 'All Levels' },
  { id: 'BEGINNER', labelVi: 'Cơ bản / Nhập môn', labelEn: 'Beginner / Fundamentals' },
  { id: 'INTERMEDIATE', labelVi: 'Trung cấp (Junior)', labelEn: 'Intermediate' },
  { id: 'SENIOR', labelVi: 'Nâng cao & Chiến thuật (Senior)', labelEn: 'Senior / Advanced & Tactics' },
];

const MODAL_QUERY_KEYS = ['book', 'courseId', 'action', 'course', 'tier'] as const;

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
      levelStr.includes('captain care') ||
      levelStr.includes('coaching care') ||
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
  const [lang, setLang] = useState<TrainingLang>(() => getInitialLang('vi'));
  const isVi = lang === 'vi';
  const tr = (vi: string, en: string) => (isVi ? vi : en);

  useEffect(() => {
    const urlLang = parseSupportedLang(searchParams.get('lang'));
    if (urlLang && urlLang !== lang) setLang(urlLang);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectLang = (next: TrainingLang) => {
    setLang(next);
    setAppLanguage(next);
  };

  const getPriceUnitLabel = useCallback(
    (course: TrainingCourse) => getLocalizedPriceUnitLabel(course, lang),
    [lang]
  );

  const savedScrollYRef = useRef<number | null>(null);

  const captureCurrentScroll = useCallback(() => {
    if (savedScrollYRef.current === null && typeof window !== 'undefined') {
      savedScrollYRef.current = window.scrollY;
    }
  }, []);

  const restoreSavedScroll = useCallback(() => {
    const targetY = savedScrollYRef.current;
    savedScrollYRef.current = null;
    if (targetY !== null && typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
        });
      });
    }
  }, []);

  /** Updates query params in-place via `window.history.replaceState` while preserving `?lang=` & any unrelated params. */
  const replaceModalUrlParams = useCallback(
    (updates: Partial<Record<(typeof MODAL_QUERY_KEYS)[number], string | null>>, syncRouterIfDirty = false) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(updates)) {
        if (!v) params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
      if (syncRouterIfDirty && MODAL_QUERY_KEYS.some((k) => searchParams.has(k))) {
        setSearchParams(params, { replace: true });
      }
    },
    [searchParams, setSearchParams]
  );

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

  // Deep Link: ?book=<id|slug>&tier=<70000|150000|250000>&level=<YOUTH|JUNIOR|SENIOR> mở thẳng Form đăng ký; ?courseId=<id> mở CourseDetailModal
  useEffect(() => {
    if (isLoading || typeof window === 'undefined') return;
    const liveParams = new URLSearchParams(window.location.search);
    const rawLevelParam = (liveParams.get('level') || '').trim().toUpperCase();
    if (rawLevelParam === 'YOUTH' || rawLevelParam === 'BEGINNER') {
      setLevelFilter('BEGINNER');
      setInitialRegLevel('Youth');
    } else if (rawLevelParam === 'JUNIOR' || rawLevelParam === 'INTERMEDIATE') {
      setLevelFilter('INTERMEDIATE');
      setInitialRegLevel('Intermediate');
    } else if (rawLevelParam === 'SENIOR') {
      setLevelFilter('SENIOR');
      setInitialRegLevel('Senior');
    } else if (liveParams.has('book') || liveParams.has('tier') || liveParams.has('courseId')) {
      setInitialRegLevel(undefined);
    }

    const slugify = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const openList = courses.filter((c) => c.isActive !== false && resolveTrainingPackageType(c) === 'OPEN_SCRIMMAGE');

    const matchCourse = (raw: string) => {
      const key = raw.trim().toLowerCase();
      const keySlug = slugify(key);
      const exact = courses.find(
        (c) => c.isActive !== false && (c.id.toLowerCase() === key || slugify(c.title) === keySlug)
      );
      if (exact) return exact;
      if (key === 'tc-scrimmage-basic' || keySlug === 'open-scrimmage-matchplay-senior') {
        return openList.find((c) => isSeniorOpenScrimmageCourse(c) && Number(c.price) <= 100000);
      }
      if (key === 'tc-scrimmage-junior' || keySlug === 'open-scrimmage-matchplay-junior') {
        return openList.find((c) => isJuniorOpenScrimmageCourse(c) && Number(c.price) <= 100000);
      }
      if (key === 'tc-scrimmage-pos' || keySlug.includes('fixed-position')) {
        return (
          openList.find((c) => /fixed position/i.test(c.title)) ||
          openList.find((c) => Math.abs(Number(c.price) - 150000) <= 40000)
        );
      }
      if (key === 'tc-scrimmage-care' || keySlug.includes('captain-care') || keySlug.includes('coaching-care')) {
        return (
          openList.find((c) => /captain care|coaching care/i.test(c.title)) ||
          openList.find((c) => Math.abs(Number(c.price) - 250000) <= 60000)
        );
      }
      return undefined;
    };

    const matchByTier = (tierRaw: string | null) => {
      const tier = Number(tierRaw);
      if (!Number.isFinite(tier) || tier <= 0) return undefined;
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
        return (
          openList.find((c) => /fixed position/i.test(c.title)) ||
          openList.find((c) => Math.abs(Number(c.price) - 150000) <= 40000) ||
          openList[0]
        );
      }
      return (
        openList.find((c) => /captain care|coaching care/i.test(c.title)) ||
        openList.find((c) => Math.abs(Number(c.price) - 250000) <= 70000) ||
        [...openList].sort((a, b) => Number(b.price) - Number(a.price))[0]
      );
    };

    const bookTarget =
      liveParams.get('book') ||
      (liveParams.get('action') === 'book' ? liveParams.get('course') || liveParams.get('courseId') : null);
    const tierParam = liveParams.get('tier');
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
        replaceModalUrlParams({ book: null, courseId: null, action: null, course: null, tier: null }, true);
        setUnavailableNotice(
          isVi
            ? 'Gói đấu tập hoặc chương trình huấn luyện bạn yêu cầu hiện đang tạm đóng hoặc không tồn tại.'
            : 'The requested training program or scrimmage session is currently unavailable or inactive.'
        );
      }
      return;
    }

    const targetCourseId = liveParams.get('courseId');
    if (!targetCourseId) return;

    const matchedCourse = matchCourse(targetCourseId);
    if (matchedCourse) {
      setDetailCourse(matchedCourse);
      setUnavailableNotice(null);
    } else {
      setDetailCourse(null);
      replaceModalUrlParams({ courseId: null }, true);
      setUnavailableNotice(
        isVi
          ? 'Gói đấu tập hoặc chương trình huấn luyện bạn yêu cầu hiện đang tạm đóng hoặc không tồn tại.'
          : 'The requested training program or scrimmage session is currently unavailable or inactive.'
      );
    }
  }, [isLoading, courses, searchParams, commercePaused, commercePauseMessage, replaceModalUrlParams, isVi]);

  const handleOpenDetail = (course: TrainingCourse) => {
    captureCurrentScroll();
    setDetailCourse(course);
    replaceModalUrlParams({ courseId: course.id, book: null, action: null, course: null, tier: null });
  };

  /** Unified clean modal close: resets detail + registration state, cleans `?book=`/`?courseId=` preserving `?lang=`, and restores exact scroll position. */
  const handleCloseAllModals = useCallback(() => {
    setDetailCourse(null);
    setIsModalOpen(false);
    setSelectedCourse(null);
    setInitialRegNotes('');
    setInitialRegSkill('');
    replaceModalUrlParams({ book: null, courseId: null, action: null, course: null, tier: null }, true);
    restoreSavedScroll();
  }, [replaceModalUrlParams, restoreSavedScroll]);

  const handleOpenRegister = (course: TrainingCourse) => {
    if (commercePaused && Number(course.price || 0) > 0) {
      setUnavailableNotice(commercePauseMessage);
      return;
    }
    if (course.isActive === false) {
      setUnavailableNotice(
        tr(
          'Gói đấu tập hoặc khóa huấn luyện này hiện đang tạm ngưng nhận đăng ký.',
          'This training course or scrimmage session is currently inactive and not accepting registrations.'
        )
      );
      return;
    }
    captureCurrentScroll();
    setDetailCourse(null);
    setSelectedCourse(course);
    setInitialRegNotes('');
    setInitialRegSkill('');
    setIsModalOpen(true);
    replaceModalUrlParams({ book: course.id, courseId: null, action: null, course: null, tier: null });
  };

  const handleEnrollFromDetail = (course: TrainingCourse) => {
    handleOpenRegister(course);
  };

  const handleBookCoach = (coach: CoachProfile) => {
    if (commercePaused) {
      setUnavailableNotice(commercePauseMessage);
      return;
    }
    const privateCourse = courses.find((c) => c.id === 'tc-1on1-mastery') || courses[0];
    if (!privateCourse) return;
    captureCurrentScroll();
    setDetailCourse(null);
    setSelectedCourse({
      ...privateCourse,
      title: `1-on-1 Private Masterclass with Coach ${coach.name}`,
      coachName: coach.name,
      coachTitle: coach.role,
      description: isVi
        ? `Buổi huấn luyện kèm riêng 1-1 chuyên sâu trực tiếp cùng ${coach.name} (${coach.role}) trên sân thảm tiêu chuẩn thi đấu.`
        : `Intensive 1-on-1 private coaching session directly with ${coach.name} (${coach.role}) on our standard competition Taraflex court.`,
    });
    setInitialRegNotes(`1-on-1 Private Session with Coach: ${coach.name} (${coach.specialty})`);
    setInitialRegSkill(`Intensive 1-on-1 Coaching with ${coach.name}: ${coach.specialty}`);
    setIsModalOpen(true);
  };

  const handleCloseRefund = useCallback(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    params.delete('refund');
    const qs = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    setSearchParams(params, { replace: true });
  }, [setSearchParams]);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white py-10 sm:py-12 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        {/* Top Bar: Breadcrumb + Page-Local VI | EN Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-400">{tr('Dịch vụ', 'Services')}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-orange-400 font-bold">
              {tr('Huấn Luyện & Đấu Tập Scrimmage', 'Training & Scrimmage')}
            </span>
          </nav>

          <div
            role="group"
            aria-label={tr('Chuyển đổi ngôn ngữ', 'Language switcher')}
            className="inline-flex items-center p-1 dva-glass-pill shadow-lg"
          >
            <button
              type="button"
              onClick={() => handleSelectLang('vi')}
              aria-pressed={lang === 'vi'}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                lang === 'vi'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🇻🇳 Tiếng Việt
            </button>
            <button
              type="button"
              onClick={() => handleSelectLang('en')}
              aria-pressed={lang === 'en'}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                lang === 'en'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🇺🇸 English
            </button>
          </div>
        </div>

        {/* Page Header */}
        <div className="border-b border-slate-800 pb-8 text-center sm:text-left space-y-3">
          <span className="text-xs font-bold text-red-500 uppercase tracking-widest bg-red-950/60 border border-red-800 px-3 py-1 rounded-full inline-block">
            {tr('Đấu Tập & Huấn Luyện DVA', 'DVA Scrimmage & Coaching')}
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-heading tracking-tight">
            {tr('Huấn Luyện & Đấu Tập Scrimmage', 'Training & Scrimmage')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
            {tr(
              'Các buổi đấu tập vãng lai hàng tuần (Open Scrimmage), cố định vị trí chuyên môn và các gói kèm kỹ thuật chuyên sâu cùng Ban huấn luyện DVA.',
              'Weekly open scrimmages, structured skill training, and dedicated player support.'
            )}
          </p>
        </div>

        {/* COMMERCE PAUSE / MAINTENANCE BANNER */}
        <CommercePauseBanner />

        {/* SECTION 1: SCRIMMAGE & TRAINING PACKAGES */}
        <div className="space-y-8">
          {unavailableNotice && (
            <div className="p-4 rounded-2xl bg-amber-950/80 border border-amber-600/50 text-amber-200 text-xs font-medium flex items-center justify-between shadow-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{unavailableNotice}</span>
              </div>
              <button
                type="button"
                aria-label={tr('Đóng thông báo', 'Dismiss notice')}
                onClick={() => setUnavailableNotice(null)}
                className="text-amber-400 hover:text-white ml-2 w-9 h-9 inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
                title={tr('Đóng', 'Dismiss')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-orange-400 uppercase tracking-wider">
                {tr('Gói Theo Buổi & Khóa Tập', 'Programs & Passes')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-heading mt-1">
                {tr('Danh Sách Gói Đấu Tập & Huấn Luyện', 'Published Scrimmage & Coaching Packages')}
              </h2>
            </div>

            {/* Level Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                {tr('Lọc theo trình độ:', 'Filter by Level:')}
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
                      {isVi ? f.labelVi : f.labelEn}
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
              <h3 className="font-heading font-bold text-white text-base">
                {tr('Chưa Có Gói Tập Ở Trình Độ Này', 'No Training Packages Available')}
              </h3>
              <p className="text-xs text-slate-400">
                {tr(
                  'Các chương trình huấn luyện và lịch đấu tập cho cấp độ này sẽ sớm được Ban huấn luyện cập nhật.',
                  'Training programs and scrimmage schedules for this level will be announced soon by the coaching staff.'
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {[...courses]
                .filter((c) => matchesLevelFilter(c, levelFilter))
                .sort((a, b) => Number(a.price || 0) - Number(b.price || 0))
                .map((rawCourse, idx) => {
                  const displayCourse = localizeCourseForDisplay(rawCourse, lang);
                  const isPrivate1on1 = rawCourse.id === 'tc-1on1-mastery';
                  const pkgType = resolveTrainingPackageType(rawCourse);
                  const scheduleSummary = formatLocalizedScheduleSummary(rawCourse.schedule, lang);

                  return (
                    <Reveal key={rawCourse.id} delay={(idx % 3) * 70} className="h-full">
                      <div
                        className={`dva-glass-card h-full p-6 sm:p-7 shadow-2xl flex flex-col justify-between relative group hover:-translate-y-1 transition-transform duration-300 ${
                          isPrivate1on1
                            ? 'border-amber-500/60 shadow-amber-950/30 ring-1 ring-amber-500/35'
                            : 'border-[#1e2738] hover:border-amber-500/50'
                        }`}
                      >
                        <div className="space-y-5">
                          {/* Top Row: Tag + Target Audience */}
                          {(displayCourse.tag || displayCourse.targetAudience) && (
                            <div className="flex items-start justify-between gap-3">
                              {displayCourse.tag ? (
                                <span
                                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-sm shrink-0 ${
                                    isPrivate1on1
                                      ? 'border-amber-500 bg-amber-500 text-black font-extrabold'
                                      : 'border-amber-600/70 bg-amber-950/40 text-amber-300'
                                  }`}
                                >
                                  {displayCourse.tag}
                                </span>
                              ) : (
                                <span />
                              )}
                              {displayCourse.targetAudience && (
                                <div className="flex items-center gap-1.5 text-slate-300 text-xs text-right">
                                  <Users className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                                  <span className="line-clamp-2 text-[11px]">{displayCourse.targetAudience}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Package Title & Recommended USAV Skill Rank Badge */}
                          <div className="space-y-2">
                            <h3 className="font-heading font-black text-xl sm:text-2xl text-amber-400 tracking-tight leading-snug">
                              {displayCourse.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                to="/information/skill-levels"
                                title={tr(
                                  'Xem bảng phân cấp trình độ chuẩn USA Volleyball (USAV)',
                                  'View USA Volleyball (USAV) Skill Level Guide'
                                )}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-950/80 hover:bg-blue-900/80 border border-blue-500/50 text-blue-200 hover:text-white text-[10px] font-black uppercase tracking-wider transition-colors"
                              >
                                <span>🇺🇸</span>
                                <span>USAV: {rawCourse.skillRankLabel || deriveDefaultUsavRangeForLevel(rawCourse.level)}</span>
                              </Link>
                              {pkgType === 'FULL_TEAM_SCRIMMAGE' && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold tracking-wide">
                                  {tr('Giao lưu vui vẻ • Không kèo', 'Friendly Matchplay • Zero Gambling')}
                                </span>
                              )}
                              {isSeniorOpenScrimmageCourse(rawCourse) && Number(rawCourse.price) <= 150000 && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/35 text-amber-300 text-[10px] font-bold tracking-wide">
                                  {tr('Luật 5-1 • Kỹ năng ≥ 7/10 • Bước 1 ổn định', '5-1 System • Skill ≥ 7/10 • Steady Passing')}
                                </span>
                              )}
                              {isJuniorOpenScrimmageCourse(rawCourse) && Number(rawCourse.price) <= 150000 && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/35 text-sky-300 text-[10px] font-bold tracking-wide">
                                  {tr('Cơ bản – Trung bình khá • Giao lưu cọ xát', 'Fundamental – Intermediate • Friendly Rally')}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Description */}
                          <p className="text-xs text-slate-300 leading-relaxed min-h-[44px]">
                            {displayCourse.description}
                          </p>

                          {/* Benefits Section */}
                          {(displayCourse.benefits || displayCourse.curriculum || []).length > 0 && (
                            <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                              <span className="text-[10px] font-black tracking-wider text-slate-400 uppercase block">
                                {tr('QUYỀN LỢI GÓI TẬP:', 'PACKAGE INCLUSIONS:')}
                              </span>
                              <div className="space-y-2">
                                {(displayCourse.benefits || displayCourse.curriculum || []).map((b, bIdx) => (
                                  <div key={bIdx} className="flex items-start gap-2.5 text-xs text-slate-200">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                    <span className="leading-snug">{b}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Assigned Coaching Staff Compact Strip */}
                          {rawCourse.coaches && rawCourse.coaches.length > 0 && (
                            <div className="flex items-center gap-2.5 pt-2 border-t border-slate-800/70">
                              <div className="flex -space-x-2 shrink-0">
                                {rawCourse.coaches.slice(0, 3).map((c) =>
                                  c.avatarUrl ? (
                                    <img
                                      key={c.id}
                                      src={optimizeCloudinaryUrl(c.avatarUrl, 96)}
                                      alt={c.name}
                                      className="w-7 h-7 rounded-full object-cover object-top bg-gradient-to-b from-[#252E42] to-[#111622] border border-amber-400/50 ring-2 ring-[#0E1320]"
                                    />
                                  ) : (
                                    <span
                                      key={c.id}
                                      className="w-7 h-7 rounded-full bg-gradient-to-br from-[#432818] to-[#1B1622] border border-amber-400/45 text-amber-200 text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0E1320]"
                                    >
                                      {c.name.slice(0, 2).toUpperCase()}
                                    </span>
                                  )
                                )}
                              </div>
                              <span className="text-[11px] text-slate-300 font-medium truncate">
                                {rawCourse.coaches.length === 1
                                  ? rawCourse.coaches[0].name
                                  : `${rawCourse.coaches.slice(0, -1).map((c) => c.name).join(', ')} & ${
                                      rawCourse.coaches[rawCourse.coaches.length - 1].name
                                    }`}
                              </span>
                            </div>
                          )}

                          {/* Schedule Box */}
                          <div className="bg-[#0B0F19] rounded-2xl p-3.5 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
                            <Calendar className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            {pkgType === 'FULL_TEAM_SCRIMMAGE' ? (
                              <div className="min-w-0 leading-snug space-y-1 text-[11px]">
                                <div>
                                  <strong className="text-amber-300">Senior:</strong>{' '}
                                  {localizeScheduleText(
                                    formatFullTeamLevelLine(getFullTeamSchedulesByLevel(rawCourse, 'Senior')),
                                    lang
                                  )}
                                </div>
                                <div>
                                  <strong className="text-sky-300">Junior:</strong>{' '}
                                  {localizeScheduleText(
                                    formatFullTeamLevelLine(getFullTeamSchedulesByLevel(rawCourse, 'Junior')),
                                    lang
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="min-w-0 leading-snug space-y-0.5">
                                {scheduleSummary && <div className="font-bold text-amber-300">{scheduleSummary}</div>}
                                <span className="block">{displayCourse.schedule}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Footer: Tuition Fee + View Details action */}
                        <div className="pt-5 mt-6 border-t border-slate-800 space-y-4">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                              <span>
                                {isScrimmagePackageType(pkgType)
                                  ? tr('PHÍ THAM GIA:', 'SESSION FEE:')
                                  : tr('HỌC PHÍ:', 'TUITION FEE:')}
                              </span>
                              {rawCourse.maxSlots > 0 && (
                                <span className="text-amber-500/90 font-medium normal-case tracking-normal">
                                  {isVi
                                    ? `Tối đa: ${rawCourse.maxSlots} (${rawCourse.enrolledSlots || 0} đã đk)`
                                    : `Max Slots: ${rawCourse.maxSlots} (${rawCourse.enrolledSlots || 0} Registered)`}
                                </span>
                              )}
                            </div>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="font-heading font-black text-2xl sm:text-3xl text-amber-400 tracking-tight font-mono">
                                {new Intl.NumberFormat('en-US').format(rawCourse.price)}
                              </span>
                              <span className="text-sm font-bold text-amber-400">VND</span>
                              <span className="text-xs text-slate-400 font-medium">{getPriceUnitLabel(rawCourse)}</span>
                            </div>
                            {displayCourse.duration && (
                              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                {tr('Thời lượng:', 'Duration:')} {displayCourse.duration}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenDetail(rawCourse)}
                            className="w-full py-3 px-4 rounded-xl font-black text-xs text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 shadow-lg shadow-orange-950/40 transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Eye className="w-4 h-4 shrink-0" />
                            <span>{tr('Xem Chi Tiết', 'View Details')}</span>
                          </button>
                        </div>
                      </div>
                    </Reveal>
                  );
                })}
            </div>
          )}
        </div>

        {/* SECTION 2: DVA ELITE COACHING STAFF */}
        <div className="space-y-8 pt-8 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-red-500 uppercase tracking-wider">
                {tr('Đội Ngũ Huấn Luyện & Cố Vấn', 'Faculty & Mentors')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-heading mt-1">
                {tr('Ban Huấn Luyện & Đội Trưởng DVA', 'DVA Coaching Team & Mentors')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
                {tr(
                  'Đội ngũ HLV và Đội trưởng giàu kinh nghiệm thực chiến, tận tâm đồng hành từ kỹ thuật nền tảng đến tư duy chiến thuật trên sân.',
                  'Passionate and experienced club coaches dedicated to building solid fundamentals, on-court confidence, and practical game tactics.'
                )}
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
              <h3 className="font-heading font-bold text-white text-sm">
                {tr('Chưa Có Hồ Sơ Huấn Luyện Viên', 'No Coach Profiles Available')}
              </h3>
              <p className="text-xs text-slate-400">
                {tr('Thông tin Ban huấn luyện sẽ sớm được cập nhật.', 'Coaching staff profiles will be updated shortly.')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {coaches.map((rawCoach) => {
                const coach = localizeCoachForDisplay(rawCoach, lang);
                return (
                  <div key={rawCoach.id} className="dva-glass-card p-5 flex flex-col justify-between shadow-xl group">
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
                          <span>
                            {tr('Cao:', 'Height:')} {coach.height}
                          </span>
                          <span>
                            {tr('Tuổi:', 'Age:')} {coach.age} ({coach.bornYear})
                          </span>
                        </div>
                      </div>

                      {/* Coach Name & Role */}
                      <div>
                        <h3 className="font-heading font-black text-lg text-white">{coach.name}</h3>
                        <p className="text-xs text-orange-400 font-semibold mt-0.5">{coach.role}</p>
                      </div>

                      {/* Experience Tag */}
                      <div className="p-2.5 rounded-xl bg-[#0B0F19] border border-slate-800 text-[11px] text-slate-300">
                        <span className="text-slate-500 block text-[10px] font-bold uppercase">
                          {tr('Kinh nghiệm', 'Experience')}
                        </span>
                        <span className="font-semibold">{coach.experience}</span>
                      </div>

                      {/* Specialty */}
                      <div className="text-xs text-slate-300 space-y-1">
                        <span className="text-slate-500 block text-[10px] font-bold uppercase">
                          {tr('Chuyên môn', 'Specialty')}
                        </span>
                        <p className="leading-snug text-slate-300">{coach.specialty}</p>
                      </div>

                      {/* Certifications */}
                      {coach.certifications && coach.certifications.length > 0 && (
                        <div className="space-y-1 pt-2 border-t border-slate-800/80">
                          <span className="text-[10px] text-slate-500 font-bold uppercase block">
                            {tr('Chứng nhận & Vai trò', 'Certifications')}
                          </span>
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

                    {/* Direct 1-on-1 VietQR Booking Button for Coach */}
                    {!commercePaused && (
                      <div className="pt-3 mt-3 border-t border-slate-800/60">
                        <button
                          type="button"
                          onClick={() => handleBookCoach(rawCoach)}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500 hover:to-orange-500 text-amber-300 hover:text-black border border-amber-500/40 hover:border-transparent font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow cursor-pointer group-hover:border-amber-400"
                        >
                          <span>{isVi ? `Đặt lịch kèm 1-1 cùng ${coach.name}` : `Book 1-on-1 with ${coach.name}`}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* COURSE DETAIL MODAL (Deep Link & Independent Package View) */}
      <CourseDetailModal
        course={detailCourse}
        isOpen={Boolean(detailCourse)}
        lang={lang}
        onClose={handleCloseAllModals}
        onEnroll={handleEnrollFromDetail}
        getPriceUnitLabel={getPriceUnitLabel}
      />

      {/* REGISTRATION & VIETQR PAYMENT MODAL (Package-Specific Forms, No Login Required) */}
      <TrainingRegistrationModal
        course={selectedCourse}
        allCourses={courses}
        isOpen={isModalOpen}
        lang={lang}
        initialNotes={initialRegNotes}
        initialTargetSkill={initialRegSkill}
        initialLevel={initialRegLevel}
        getPriceUnitLabel={getPriceUnitLabel}
        onClose={handleCloseAllModals}
      />

      <RefundRequestModal code={searchParams.get('refund')} onClose={handleCloseRefund} />
    </div>
  );
};
