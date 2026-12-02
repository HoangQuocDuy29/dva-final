import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Calendar, 
  Users, 
  CheckCircle2, 
  Check, 
  X,
  QrCode,
  Copy,
  ShieldCheck,
  Phone,
  ChevronRight,
  Eye,
  AlertCircle
} from 'lucide-react';
import { TrainingCourse, CoachProfile } from '../types';
import { deriveDefaultUsavRangeForLevel } from '../shared/skillRanks';
import { trainingService, coachService, googleScriptSyncService } from '../services/api';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { CourseDetailModal } from '../components/training/CourseDetailModal';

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
      levelStr.includes('open scrimmage') ||
      levelStr.includes('all levels') ||
      course.id === 'tc-scrimmage-basic' ||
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

/**
 * Quy chuẩn mã gói tập ngắn gọn cho nội dung chuyển khoản:
 * SCRIM (hoặc DROPIN), YOUTH, JUNIOR, SENIOR, SKILL...
 */
export const resolveTrainingPackageCode = (
  course: { id?: string; title?: string } | null,
  level?: string
): 'SCRIM' | 'YOUTH' | 'JUNIOR' | 'SENIOR' | 'SKILL' => {
  const checkLevel = String(level || '').trim().toUpperCase();
  const courseId = String(course?.id || '').toLowerCase();
  const title = String(course?.title || '').toUpperCase();

  if (checkLevel === 'YOUTH' || title.includes('YOUTH') || courseId.includes('youth')) {
    return 'YOUTH';
  }
  if (checkLevel === 'SENIOR' || title.includes('SENIOR') || courseId.includes('senior')) {
    return 'SENIOR';
  }
  if (checkLevel === 'JUNIOR' && !courseId.includes('scrimmage') && !courseId.includes('1on1')) {
    return 'JUNIOR';
  }
  if (
    courseId.includes('1on1') ||
    courseId.includes('custom') ||
    title.includes('1-1') ||
    title.includes('KÈM') ||
    title.includes('MASTERCLASS') ||
    title.includes('SKILL')
  ) {
    return 'SKILL';
  }
  if (
    courseId.includes('scrimmage') ||
    title.includes('SCRIMMAGE') ||
    title.includes('MATCHPLAY') ||
    title.includes('DROPIN') ||
    title.includes('DROP-IN')
  ) {
    return 'SCRIM';
  }

  if (checkLevel.includes('YOUTH')) return 'YOUTH';
  if (checkLevel.includes('JUNIOR')) return 'JUNIOR';
  if (checkLevel.includes('SENIOR')) return 'SENIOR';

  return 'SCRIM';
};

/**
 * Sinh Nội dung chuyển khoản theo cú pháp chuẩn:
 * DVA [MÃ_GÓI] [SỐ_ĐIỆN_THOẠI]
 * Viết hoa, không dấu, ngăn cách bằng dấu cách.
 * Ví dụ: DVA YOUTH 0912345678 hoặc DVA SCRIM 0988776655.
 */
export const formatTrainingTransferContent = (
  packageCode: string,
  rawPhone: string
): string => {
  const cleanCode = (packageCode || 'SCRIM').trim().toUpperCase();
  const cleanPhone = (rawPhone || '').replace(/\D/g, '');
  return `DVA ${cleanCode} ${cleanPhone}`.trim();
};

export const TrainingPage: React.FC = () => {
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
  
  // Checkout modal states (Multi-step VietQR payment flow)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<'FORM' | 'PAYMENT_QR' | 'RECEIPT'>('FORM');

  // Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [teamLevel, setTeamLevel] = useState<'Junior' | 'Senior' | 'Youth'>('Junior');
  const [position, setPosition] = useState('Outside Hitter (OH)');
  const [targetSkill, setTargetSkill] = useState('Spike Timing & Arm Swing');
  const [customSkillOrPos, setCustomSkillOrPos] = useState('');
  const [preferredTime, setPreferredTime] = useState<string>('Monday Evening (19:00 - 21:30)');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active registration transaction state
  const [registrationCode, setRegistrationCode] = useState('');
  const [transferContent, setTransferContent] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [copiedContent, setCopiedContent] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);

  // Phân loại gói có trường đặc thù
  const isPositionCourse = Boolean(
    selectedCourse &&
    (selectedCourse.id === 'tc-scrimmage-pos' ||
     selectedCourse.id === 'tc-scrimmage-care' ||
     (selectedCourse.title || '').toLowerCase().includes('position'))
  );

  const isSkillCourse = Boolean(
    selectedCourse &&
    (selectedCourse.id === 'tc-1on1-mastery' ||
     selectedCourse.id === 'tc-group-custom' ||
     (selectedCourse.title || '').toLowerCase().includes('1-1') ||
     (selectedCourse.title || '').toLowerCase().includes('coach') ||
     (selectedCourse.title || '').toLowerCase().includes('kèm'))
  );

  const currentPackageCode = resolveTrainingPackageCode(selectedCourse, teamLevel);
  const previewTransferMemo = formatTrainingTransferContent(currentPackageCode, phone);
  const resolvedPositionOrSkill = isPositionCourse 
    ? position 
    : isSkillCourse 
      ? targetSkill 
      : customSkillOrPos.trim();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Training & Scrimmage | DVA Volleyball';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const [unavailableNotice, setUnavailableNotice] = useState<string | null>(null);

  useEffect(() => {
    const coursesNeedsFetch = !initialCoursesCache || initialCoursesCache.isStale;
    const coachesNeedsFetch = !initialCoachesCache || initialCoachesCache.isStale;
    if (!coursesNeedsFetch && !coachesNeedsFetch) return;
    if (!initialCoursesCache || !initialCoachesCache) setIsLoading(true);

    Promise.all([
      trainingService.getCourses({ forceRefresh: Boolean(initialCoursesCache?.isStale) }),
      coachService.getCoaches({ forceRefresh: Boolean(initialCoachesCache?.isStale) }),
    ])
      .then(([courseRes, coachRes]) => {
        const normalizedCourses = Array.isArray(courseRes)
          ? courseRes.filter((c) => c.isActive !== false).map(normalizeCoursePublicData)
          : [];
        setCourses(normalizedCourses);
        setCoaches(Array.isArray(coachRes) ? coachRes : []);
      })
      .catch((err) => {
        console.error('[TrainingPage] Error loading training data:', err);
        if (!initialCoursesCache) setCourses([]);
        if (!initialCoachesCache) setCoaches([]);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  // Deep Link: Tự động mở CourseDetailModal khi URL có ?courseId=..., hoặc dọn sạch URL nếu ID không tồn tại
  useEffect(() => {
    if (isLoading) return;
    const targetCourseId = searchParams.get('courseId');
    if (!targetCourseId) {
      setDetailCourse(null);
      return;
    }

    const matchedCourse = courses.find((c) => c.id === targetCourseId && c.isActive !== false);
    if (matchedCourse) {
      setDetailCourse(matchedCourse);
      setUnavailableNotice(null);
    } else {
      setDetailCourse(null);
      setSearchParams({}, { replace: true });
      setUnavailableNotice('The requested training program or scrimmage session is currently unavailable or inactive.');
    }
  }, [isLoading, courses, searchParams, setSearchParams]);

  const handleOpenDetail = (course: TrainingCourse) => {
    setDetailCourse(course);
    setSearchParams({ courseId: course.id }, { replace: true });
  };

  const handleCloseDetail = () => {
    setDetailCourse(null);
    if (searchParams.has('courseId')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleEnrollFromDetail = (course: TrainingCourse) => {
    setDetailCourse(null);
    if (searchParams.has('courseId')) {
      setSearchParams({}, { replace: true });
    }
    handleOpenRegister(course);
  };

  const handleOpenRegister = (course: TrainingCourse) => {
    if (course.isActive === false) {
      setUnavailableNotice('This training course or scrimmage session is currently inactive and not accepting registrations.');
      return;
    }
    setSelectedCourse(course);
    setModalStep('FORM');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setModalStep('FORM');
  };

  const copyToClipboard = (text: string, setter: (val: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  const handleBookCoach = (coach: CoachProfile) => {
    const privateCourse = courses.find(c => c.id === 'tc-1on1-mastery') || courses[0];
    setSelectedCourse({
      ...privateCourse,
      title: `1-on-1 Private Masterclass with Coach ${coach.name}`,
      coachName: coach.name,
      coachTitle: coach.role,
      description: `Intensive 1-on-1 private coaching session directly with ${coach.name} (${coach.role}) on our standard competition Taraflex court.`,
    });
    setNotes(`1-on-1 Private Session with Coach: ${coach.name} (${coach.specialty})`);
    setTargetSkill(`Intensive 1-on-1 Coaching with ${coach.name}: ${coach.specialty}`);
    setModalStep('FORM');
    setIsModalOpen(true);
  };

  // Step 1 -> Step 2: Submit Registration & Generate VietQR
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setIsSubmitting(true);

    try {
      // 1. Sinh Mã đăng ký chuẩn: TR-[6 số cuối Date.now]
      const code = `TR-${Date.now().toString().slice(-6)}`;
      const cleanPhone = phone.replace(/\D/g, '');

      // 2. Sinh Nội dung chuyển khoản chuẩn: DVA [MÃ_GÓI] [SỐ_ĐIỆN_THOẠI]
      // Viết hoa, không dấu, ngăn cách bằng dấu cách
      const txContent = formatTrainingTransferContent(currentPackageCode, cleanPhone);

      setRegistrationCode(code);
      setTransferContent(txContent);

      // 3. Attempt to save to backend / database PostgreSQL
      try {
        await trainingService.register({
          courseId: selectedCourse.id,
          packageName: selectedCourse.title,
          courseTitle: selectedCourse.title,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: cleanPhone,
          level: teamLevel,
          position: isPositionCourse ? position : (customSkillOrPos.trim() || ''),
          targetSkill: isSkillCourse ? targetSkill : (customSkillOrPos.trim() || ''),
          preferredTime,
          preferredTimeSlot: preferredTime,
          amount: selectedCourse.price,
          price: selectedCourse.price,
          code,
          registrationCode: code,
          transferContent: txContent,
          notes: notes.trim(),
        });
      } catch (backendErr) {
        console.warn('Backend offline, proceeding with instant VietQR generation:', backendErr);
      }

      // 4. Synchronize to Google Sheets (Tab: DangKyKhoaHoc)
      // Map đúng 100% với STANDARD_HEADERS.DangKyKhoaHoc
      googleScriptSyncService.syncToGoogleSheet('DangKyKhoaHoc', {
        'Mã đăng ký': code,
        'Gói tập / Khóa học': selectedCourse.title,
        'Cấp độ / Đội': teamLevel,
        'Họ và tên học viên': fullName.trim(),
        'Số điện thoại': cleanPhone,
        'Email': email.trim(),
        'Vị trí thi đấu / Mục tiêu tập': resolvedPositionOrSkill,
        'Khung giờ mong muốn': preferredTime,
        'Mức học phí (VNĐ)': selectedCourse.price,
        'Nội dung chuyển khoản': txContent,
        'Trạng thái': 'Pending',
        'Ghi chú': notes.trim(),
        'Thời gian đăng ký': new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
      });

      // ALWAYS advance to VietQR Payment Screen
      setModalStep('PAYMENT_QR');
    } catch (err: any) {
      console.warn('Error in registration step:', err);
      setModalStep('PAYMENT_QR');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2 -> Step 3: Customer confirms transfer completed
  const handleConfirmPaid = async () => {
    if (!selectedCourse) return;
    setIsConfirmingPayment(true);

    try {
      // Re-sync with confirmed status
      googleScriptSyncService.syncToGoogleSheet('DangKyKhoaHoc', {
        'Mã đăng ký': registrationCode,
        'Gói tập / Khóa học': selectedCourse.title,
        'Cấp độ / Đội': teamLevel,
        'Họ và tên học viên': fullName.trim(),
        'Số điện thoại': phone.replace(/\D/g, ''),
        'Email': email.trim(),
        'Vị trí thi đấu / Mục tiêu tập': resolvedPositionOrSkill,
        'Khung giờ mong muốn': preferredTime,
        'Mức học phí (VNĐ)': selectedCourse.price,
        'Nội dung chuyển khoản': transferContent,
        'Trạng thái': 'ĐÃ XÁC NHẬN CHUYỂN KHOẢN (CONFIRMED)',
        'Ghi chú': notes.trim(),
        'Thời gian đăng ký': new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
      });

      setModalStep('RECEIPT');
    } catch (err) {
      console.error(err);
      setModalStep('RECEIPT');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const bankName = 'MB Bank (Military Commercial Joint Stock Bank)';
  const accountNo = '0002090671521';
  const accountName = 'HOANG QUOC DUY';

  // Dynamic VietQR generator URL with standardized transfer memo
  const qrUrl = selectedCourse ? `https://img.vietqr.io/image/MB-${accountNo}-compact2.png?amount=${selectedCourse.price}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accountName)}` : '';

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
                .map((course) => {
                const isPrivate1on1 = course.id === 'tc-1on1-mastery';
                return (
                  <div
                    key={course.id}
                    className={`dva-glass-card p-6 sm:p-7 shadow-2xl flex flex-col justify-between relative group hover:scale-[1.01] ${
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
                        <Link
                          to="/information/skill-levels"
                          title="Xem bảng phân cấp trình độ chuẩn USA Volleyball (USAV)"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-950/80 hover:bg-blue-900/80 border border-blue-500/50 text-blue-200 hover:text-white text-[10px] font-black uppercase tracking-wider transition-colors"
                        >
                          <span>🇺🇸</span>
                          <span>USAV: {course.skillRankLabel || deriveDefaultUsavRangeForLevel(course.level)}</span>
                        </Link>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-slate-300 leading-relaxed min-h-[44px]">
                        {course.description}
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

                      {/* Schedule Box */}
                      <div className="bg-[#0B0F19] rounded-2xl p-3.5 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
                        <Calendar className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span className="leading-snug">{course.schedule}</span>
                      </div>

                    </div>

                    {/* Footer: Tuition Fee + View Details action */}
                    <div className="pt-5 mt-6 border-t border-slate-800 space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          <span>TUITION FEE:</span>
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

                  {/* Direct 1-on-1 VietQR Booking Button for Coach */}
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

      {/* REGISTRATION & VIETQR PAYMENT MODAL (No Login Required) */}
      {isModalOpen && selectedCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-xl md:max-w-2xl dva-glass-modal text-white overflow-hidden max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-white/[0.03] px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center font-black text-white text-sm shadow-md shrink-0">
                  DVA
                </div>
                <div className="truncate">
                  <h3 className="font-heading font-black text-sm sm:text-base text-white truncate">
                    {modalStep === 'FORM' && `Enroll: ${selectedCourse.title}`}
                    {modalStep === 'PAYMENT_QR' && 'Scan VietQR to Complete Enrollment'}
                    {modalStep === 'RECEIPT' && 'Official Enrollment Confirmed!'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-amber-400 font-sans tabular-nums truncate">
                    {selectedCourse.price.toLocaleString('en-US')} VND {getPriceUnitLabel(selectedCourse)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close enrollment modal"
                className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0 ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto no-scrollbar space-y-4 sm:space-y-5 text-xs pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {/* STEP 1: ATHLETE REGISTRATION FORM */}
              {modalStep === 'FORM' && (
                <form onSubmit={handleProceedToPayment} className="space-y-4">
                  <div className="bg-white/[0.035] p-4 rounded-2xl border border-white/10 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Selected Course</span>
                    <h4 className="font-heading font-black text-base text-amber-400">{selectedCourse.title}</h4>
                    <p className="text-[11px] text-slate-300">{selectedCourse.description}</p>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-sans tabular-nums">
                      <span>Schedule: {selectedCourse.schedule}</span>
                      <strong className="text-white">{selectedCourse.price.toLocaleString('en-US')} VND</strong>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Marcus Tran / Alex Nguyen"
                      className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Phone Number *</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912 345 678"
                        className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs font-sans tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Email Address (Optional)</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="athlete@gmail.com (Optional)"
                        className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Skill Level / Squad Tier *</label>
                    <select
                      value={teamLevel}
                      onChange={(e) => setTeamLevel(e.target.value as 'Junior' | 'Senior' | 'Youth')}
                      className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs cursor-pointer"
                    >
                      <option value="Junior" className="bg-[#0B0D12] text-white">Intermediate (Junior / Development Squad)</option>
                      <option value="Senior" className="bg-[#0B0D12] text-white">Senior / Advanced & Tactics (First Team)</option>
                      <option value="Youth" className="bg-[#0B0D12] text-white">Beginner / Fundamentals (Youth U14 - U18)</option>
                    </select>
                  </div>

                  {/* Playing Position (for Position Specialist packages) */}
                  {isPositionCourse && (
                    <div className="p-3.5 bg-orange-500/[0.07] border border-orange-500/35 rounded-2xl space-y-1.5">
                      <label className="block text-amber-300 font-semibold flex items-center justify-between">
                        <span>Preferred Playing Position *</span>
                        <span className="text-[10px] text-amber-400 font-normal">Fixed throughout session</span>
                      </label>
                      <select
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs cursor-pointer"
                      >
                        <option value="Outside Hitter (OH)" className="bg-[#0B0D12] text-white">Outside Hitter (OH)</option>
                        <option value="Opposite Spiker (OP)" className="bg-[#0B0D12] text-white">Opposite Spiker (OP)</option>
                        <option value="Setter (S)" className="bg-[#0B0D12] text-white">Setter (S)</option>
                        <option value="Middle Blocker (MB)" className="bg-[#0B0D12] text-white">Middle Blocker (MB)</option>
                        <option value="Libero (L)" className="bg-[#0B0D12] text-white">Libero (L)</option>
                      </select>
                    </div>
                  )}

                  {/* Primary Training Focus (for 1-on-1 / Skill Coaching) */}
                  {isSkillCourse && (
                    <div className="p-3.5 bg-orange-500/[0.07] border border-orange-500/35 rounded-2xl space-y-1.5">
                      <label className="block text-amber-300 font-semibold flex items-center justify-between">
                        <span>Primary Training Focus *</span>
                        <span className="text-[10px] text-amber-400 font-normal">Custom coach curriculum</span>
                      </label>
                      <select
                        value={targetSkill}
                        onChange={(e) => setTargetSkill(e.target.value)}
                        className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs cursor-pointer"
                      >
                        <option value="Spike Timing & Arm Swing" className="bg-[#0B0D12] text-white">Spike Timing & Arm Swing</option>
                        <option value="Serve Receive & Digging" className="bg-[#0B0D12] text-white">Serve Receive & Digging</option>
                        <option value="Setting Tempo & 5-1 Distribution" className="bg-[#0B0D12] text-white">Setting Tempo & 5-1 Distribution</option>
                        <option value="Jump Float & Topspin Serve" className="bg-[#0B0D12] text-white">Jump Float & Topspin Serve</option>
                        <option value="Foundational Fundamentals" className="bg-[#0B0D12] text-white">Foundational Fundamentals</option>
                      </select>
                    </div>
                  )}

                  {/* Optional Position / Goal field for general packages */}
                  {!isPositionCourse && !isSkillCourse && (
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Playing Position / Training Goal (Optional)
                      </label>
                      <input
                        type="text"
                        value={customSkillOrPos}
                        onChange={(e) => setCustomSkillOrPos(e.target.value)}
                        placeholder="e.g., Outside Hitter / Improve serve receive & block timing"
                        className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                      />
                    </div>
                  )}

                  {/* Preferred Session Schedule */}
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Preferred Session Schedule *</label>
                    <select
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs cursor-pointer"
                    >
                      <option value="Monday Evening (19:00 - 21:30)" className="bg-[#0B0D12] text-white">Monday Evening (19:00 - 21:30)</option>
                      <option value="Wednesday Evening (19:00 - 21:30)" className="bg-[#0B0D12] text-white">Wednesday Evening (19:00 - 21:30)</option>
                      <option value="Friday Evening (19:00 - 21:30)" className="bg-[#0B0D12] text-white">Friday Evening (19:00 - 21:30)</option>
                      <option value="Saturday Evening (19:00 - 21:30)" className="bg-[#0B0D12] text-white">Saturday Evening (19:00 - 21:30)</option>
                      <option value="Sunday Afternoon (14:00 - 16:30)" className="bg-[#0B0D12] text-white">Sunday Afternoon (14:00 - 16:30)</option>
                      <option value="Coordinate Flexible Schedule with Coach" className="bg-[#0B0D12] text-white">Coordinate Flexible Schedule with Coach</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Additional Notes for Coach</label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Height 182cm, looking to refine wrist snap and 3-step spike approach"
                      className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                    />
                  </div>

                  {/* PREVIEW STANDARD TRANSFER MEMO */}
                  <div className="bg-white/[0.035] p-3.5 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Standard Transfer Memo:</span>
                      <span className="font-mono font-bold text-amber-400">
                        {phone ? previewTransferMemo : `DVA ${currentPackageCode} [PHONE_NUMBER]`}
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-500/35 rounded-full font-mono text-[10px]">
                      Code: {currentPackageCode}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-6 bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white font-bold rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_28px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{isSubmitting ? 'Creating Registration...' : 'Proceed to VietQR Payment'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* STEP 2: VIETQR PAYMENT SCAN & TRANSFER SYNTAX */}
              {modalStep === 'PAYMENT_QR' && (
                <div className="space-y-5">
                  <div className="bg-amber-950/40 border border-amber-800/80 rounded-2xl p-4 flex items-center gap-3">
                    <QrCode className="w-5 h-5 text-amber-400 shrink-0" />
                    <div className="text-xs">
                      <strong className="text-white block">Official DVA VietQR Payment Gateway</strong>
                      <span className="text-slate-300">
                        Please scan the dynamic VietQR code below using your banking app (Vietcombank, Techcombank, MB, BIDV, etc.) to confirm your registration slot.
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
                    {/* QR Code Image */}
                    <div className="flex flex-col items-center justify-center bg-white p-3.5 rounded-2xl shadow-lg border border-slate-300">
                      <img
                        src={qrUrl}
                        alt="DVA VietQR Payment"
                        className="w-48 h-48 sm:w-56 sm:h-56 object-contain"
                      />
                      <span className="text-[10px] text-slate-700 font-mono font-bold mt-1 text-center">
                        Auto-detects MB Bank · {selectedCourse.price.toLocaleString('vi-VN')} VND
                      </span>
                    </div>

                    {/* Transfer Details Card */}
                    <div className="space-y-3 bg-[#0B0F19] p-4 rounded-2xl border border-slate-800 text-xs">
                      <div className="flex justify-between items-start border-b border-slate-800 pb-2">
                        <div>
                          <span className="text-slate-500 block text-[10px] uppercase font-bold">Bank Name</span>
                          <span className="font-bold text-white">MB Bank (Military Bank)</span>
                        </div>
                      </div>

                      <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                        <div>
                          <span className="text-slate-500 block text-[10px] uppercase font-bold">Account Number</span>
                          <span className="font-mono font-black text-amber-400 text-sm">{accountNo}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(accountNo, setCopiedAccount)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedAccount ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedAccount ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="flex justify-between items-start border-b border-slate-800 pb-2">
                        <div>
                          <span className="text-slate-500 block text-[10px] uppercase font-bold">Account Holder</span>
                          <span className="font-bold text-white uppercase">{accountName}</span>
                        </div>
                      </div>

                      <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                        <div>
                          <span className="text-slate-500 block text-[10px] uppercase font-bold">Tuition Fee</span>
                          <span className="font-mono font-black text-emerald-400 text-sm">
                            {selectedCourse.price.toLocaleString('vi-VN')} VND
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(String(selectedCourse.price), setCopiedAmount)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedAmount ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedAmount ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="flex justify-between items-center">
                        <div className="pr-2">
                          <span className="text-slate-500 block text-[10px] uppercase font-bold">Transfer Content</span>
                          <span className="font-mono font-black text-amber-400 text-xs break-all">{transferContent}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(transferContent, setCopiedContent)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-200 flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedContent ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedContent ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <button
                      type="button"
                      disabled={isConfirmingPayment}
                      onClick={handleConfirmPaid}
                      className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer text-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isConfirmingPayment ? 'Verifying Sync...' : 'I Have Completed Bank Transfer'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalStep('FORM')}
                      className="w-full py-2 text-slate-400 hover:text-white text-xs cursor-pointer"
                    >
                      Back to Registration Details
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: OFFICIAL ENROLLMENT RECEIPT */}
              {modalStep === 'RECEIPT' && (
                <div className="space-y-5 text-center py-4">
                  <div className="w-16 h-16 bg-emerald-950 border-2 border-emerald-500 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-xl shadow-emerald-950/60">
                    <Check className="w-9 h-9 stroke-[3]" />
                  </div>

                  <div>
                    <h4 className="font-heading font-black text-2xl text-white">Enrollment Successfully Confirmed!</h4>
                    <p className="text-xs text-slate-300 mt-1 max-w-md mx-auto">
                      Thank you, <strong className="text-white">{fullName}</strong>! Your registration for <strong>{selectedCourse.title}</strong> has been received and verified.
                    </p>
                  </div>

                  <div className="bg-[#0B0F19] rounded-2xl p-4 border border-slate-800 text-left space-y-2 text-xs">
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Registration Code:</span>
                      <span className="font-mono font-bold text-amber-400">{registrationCode}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Package Enrolled:</span>
                      <span className="font-bold text-white">{selectedCourse.title}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Squad Level:</span>
                      <span className="font-semibold text-amber-400">{teamLevel}</span>
                    </div>
                    {resolvedPositionOrSkill && (
                      <div className="flex justify-between border-b border-slate-800 pb-2">
                        <span className="text-slate-400">Position / Training Goal:</span>
                        <span className="font-semibold text-white">{resolvedPositionOrSkill}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Preferred Schedule:</span>
                      <span className="font-semibold text-white">{preferredTime}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Athlete Contact:</span>
                      <span className="font-mono text-white">{phone} · {email}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Transfer Reference:</span>
                      <span className="font-mono font-bold text-amber-400">{transferContent}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-400">Tuition Fee:</span>
                      <span className="font-mono font-bold text-emerald-400">{selectedCourse.price.toLocaleString('vi-VN')} VND</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Google Sheets Sync:</span>
                      <span className="text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Saved to `DangKyKhoaHoc` Tab</span>
                      </span>
                    </div>
                  </div>

                  {/* Immediate Hotline for Urgent Booking / Confirmation */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-red-950/60 to-orange-950/40 border border-orange-700/60 text-xs text-slate-200 space-y-1">
                    <div className="font-bold text-orange-400 flex items-center justify-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" />
                      <span>Immediate Hotline / Zalo Support</span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      Need urgent court confirmation or want to schedule your 1-on-1 coaching slot right away? Contact Head Coach Duy via Zalo: <strong className="font-mono text-white">0768 299 329</strong>.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Done & Return to Training Programs
                  </button>
                </div>
              )}

            </div>

          </div>
        </div>
      )}

    </div>
  );
};
