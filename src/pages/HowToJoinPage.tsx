import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle, ArrowRight, Award, Calendar, CalendarDays, CheckCircle2, ChevronRight,
  Clock, Compass, ExternalLink, Footprints, HeartHandshake, HelpCircle, MapPin,
  MessageCircle, QrCode, RefreshCcw, ShieldAlert, Sparkles, Star,
  UserPlus, Users, Utensils,
} from 'lucide-react';
import { ContactBanner } from '../components/common/ContactBanner';
import { getInitialLang, parseSupportedLang, setAppLanguage } from '../lib/i18n';
import type { ClubScheduleSlot, ClubScheduleTargetLevel, TrainingCourse } from '../types';
import { clubScheduleService, trainingService } from '../services/api';
import {
  isJuniorOpenScrimmageCourse,
  isSeniorOpenScrimmageCourse,
  resolveTrainingPackageType,
} from '../shared/trainingPackages';
import { getLocalizedPriceUnitLabel } from '../shared/trainingI18n';
import {
  DEFAULT_CLUB_SCHEDULE_FALLBACK,
  getClubScheduleLevelTheme,
  getLocalizedClubScheduleSlot,
  splitSessionDayTime,
} from '../utils/clubSchedule';

const TrainingRegistrationModal = lazy(() =>
  import('../components/training/TrainingRegistrationModal').then((m) => ({
    default: m.TrainingRegistrationModal,
  }))
);

type DropInPackageKey = '70K_SENIOR' | '70K_JUNIOR' | '150K_POS' | '250K_CARE';

const FALLBACK_DROPIN_COURSES: Record<DropInPackageKey, TrainingCourse> = {
  '70K_SENIOR': {
    id: 'tc-scrimmage-basic',
    title: 'Open Scrimmage Matchplay (Senior)',
    level: 'Open Scrimmage',
    tag: 'MOST POPULAR',
    targetAudience: 'VĐV phong trào trình độ tốt nắm vững luật xoay cầu 5-1',
    price: 70000,
    priceUnit: '/ player / session',
    schedule: 'Thứ 2 (19:00 - 21:30) • Thứ 4 (19:00 - 21:30) • Thứ 7 (19:00 - 21:30)',
    duration: '2.5 hours of competitive matchplay',
    coachName: 'DVA Match Coordinator',
    coachTitle: 'Team Captain & Match Coordinator',
    description:
      'Trận đấu giao lưu vui vẻ nhưng level tốt & nhịp độ cao trên sân thảm Taraflex & bóng Mikasa V200W — yêu cầu nắm vững luật xoay cầu 5-1 và bắt bước 1 ổn định.',
    benefits: [
      '2.5–3h đấu tập thực chiến (5–6 set), sân thảm Taraflex & bóng Mikasa V200W',
      'Chia đội cân bằng, luân phiên đổi vị trí công bằng qua từng set',
    ],
    curriculum: [],
    maxSlots: 21,
    enrolledSlots: 0,
  },
  '70K_JUNIOR': {
    id: 'tc-scrimmage-junior',
    title: 'Open Scrimmage Matchplay (Junior)',
    level: 'JUNIOR',
    skillRankLabel: 'C – B',
    tag: 'CASUAL PASS JUNIOR',
    targetAudience: 'Người chơi trình độ cơ bản – trung bình khá muốn cọ xát thực chiến',
    price: 70000,
    priceUnit: '/ player / session',
    schedule: 'Thứ 6 (19:00 - 21:30) • Chủ Nhật (14:30 - 17:00)',
    duration: '2.5 hours of balanced matchplay',
    coachName: 'DVA Match Coordinator',
    coachTitle: 'Team Captain & Match Coordinator',
    description:
      'Buổi giao lưu cọ xát vui vẻ dành cho trình độ cơ bản – trung bình khá; nắm luật thi đấu cơ bản, biết di chuyển theo vị trí và giữ bóng qua lưới ổn định.',
    benefits: [
      '2.5 tiếng chia đội giao lưu thực chiến cân bằng trình độ',
      'Sân thảm tiêu chuẩn FIVB & bóng thi đấu Mikasa V200W',
    ],
    curriculum: [],
    maxSlots: 21,
    enrolledSlots: 0,
  },
  '150K_POS': {
    id: 'tc-scrimmage-pos',
    title: 'Scrimmage + Fixed Position',
    level: 'Position Specialist',
    tag: 'POPULAR CHOICE',
    targetAudience: 'Người chơi muốn được đảm bảo cố định đúng vị trí sở trường (OH, OP, S, MB, L) suốt buổi',
    price: 150000,
    priceUnit: '/ player / session',
    schedule: 'Thứ 2 • Thứ 4 • Thứ 6 • Thứ 7 (19:00 - 21:30) • Chủ Nhật (14:00 - 16:30)',
    duration: '2.5 hours position-specific scrimmage',
    coachName: 'DVA Tactical Staff',
    coachTitle: '5-1 System Coordinator',
    description:
      'Khóa cứng vị trí chuyên môn bạn yêu thích xuyên suốt toàn bộ các set đấu mà không phải luân phiên đổi vị trí (OH, OP, S, MB hoặc Libero).',
    benefits: [
      'Khóa cố định 100% vị trí sở trường (OH / OP / MB / S / L) suốt buổi',
      'Vận hành đội hình 5-1 / 6-2 bài bản & phân phối bóng đồng đều',
      'Khởi động đập biên & phòng thủ chuyên biệt theo vị trí',
    ],
    curriculum: [],
    maxSlots: 18,
    enrolledSlots: 0,
  },
  '250K_CARE': {
    id: 'tc-scrimmage-care',
    title: 'Scrimmage + Position + Captain Care',
    level: 'VIP Progression',
    tag: 'VIP PROGRESSION',
    targetAudience: 'Người chơi muốn được Đội trưởng / HLV theo sát sửa kỹ thuật trực tiếp ngay trong từng pha bóng',
    price: 250000,
    priceUnit: '/ player / session',
    schedule: 'Thứ 2 • Thứ 4 • Thứ 6 • Thứ 7 (19:00 - 21:30) • Chủ Nhật (14:00 - 16:30)',
    duration: '2.5 hours with full-time coach care',
    coachName: 'Coach Hoang Quoc Duy & Senior Staff',
    coachTitle: 'Head Coach On-Court Mentorship',
    description:
      'Trải nghiệm đấu tập trọn vẹn nhất: Cố định vị trí sở trường kèm Đội trưởng / HLV theo sát từng pha bóng, chỉ ra lỗi kỹ thuật và điều chỉnh trực tiếp qua từng set đấu.',
    benefits: [
      'Bao gồm toàn bộ quyền lợi cố định vị trí của gói 150k',
      'Đội trưởng / HLV theo sát 100% buổi chơi, chỉnh nhịp đà – gập cổ tay – bọc lót ngay trên sân',
      'Nhận đánh giá kỹ thuật cá nhân & bài tập khắc phục riêng cuối buổi',
      '+ 1 chai nước Pocari giữ năng lượng',
    ],
    curriculum: [],
    maxSlots: 12,
    enrolledSlots: 0,
  },
};

const SQUAD_ORDER: ClubScheduleTargetLevel[] = ['YOUTH', 'JUNIOR', 'SENIOR'];

export const HowToJoinPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [lang, setLang] = useState<'vi' | 'en'>(() => getInitialLang('vi'));
  const [isDropInExpanded, setIsDropInExpanded] = useState(false);
  const isVi = lang === 'vi';
  const tr = (vi: string, en: string) => (isVi ? vi : en);

  useEffect(() => {
    const urlLang = parseSupportedLang(searchParams.get('lang'));
    if (urlLang && urlLang !== lang) setLang(urlLang);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectLang = (next: 'vi' | 'en') => { setLang(next); setAppLanguage(next); };

  // Live schedule slots managed by SUPERADMIN in Admin Dashboard
  const [scheduleSlots, setScheduleSlots] = useState<ClubScheduleSlot[]>(
    () => clubScheduleService.getCachedPublic() ?? DEFAULT_CLUB_SCHEDULE_FALLBACK
  );
  const [scrimmageCourses, setScrimmageCourses] = useState<TrainingCourse[]>(
    () => (trainingService.getCachedCourses()?.data ?? []).filter((c) => c.isActive !== false)
  );

  useEffect(() => {
    let active = true;
    clubScheduleService
      .getPublic()
      .then((rows) => {
        if (active && Array.isArray(rows) && rows.length > 0) setScheduleSlots(rows);
      })
      .catch(() => {});
    trainingService
      .getCourses()
      .then((rows) => {
        if (active && Array.isArray(rows)) {
          setScrimmageCourses(rows.filter((c) => c.isActive !== false));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const resolvedDropInPackages = useMemo(() => {
    const openList = scrimmageCourses.filter((c) => resolveTrainingPackageType(c) === 'OPEN_SCRIMMAGE');
    const senior70k =
      openList.find((c) => isSeniorOpenScrimmageCourse(c) && Number(c.price) <= 100000) ||
      openList.find((c) => c.id === 'tc-scrimmage-basic' || /open scrimmage.*senior/i.test(c.title));
    const junior70k =
      openList.find((c) => isJuniorOpenScrimmageCourse(c) && Number(c.price) <= 100000) ||
      openList.find((c) => c.id === 'tc-scrimmage-junior' || /open scrimmage.*junior/i.test(c.title));
    const fixedPos150k =
      openList.find((c) => c.id === 'tc-scrimmage-pos' || /fixed position/i.test(c.title)) ||
      openList.find((c) => Math.abs(Number(c.price) - 150000) <= 35000);
    const captainCare250k =
      openList.find((c) => c.id === 'tc-scrimmage-care' || /captain care|coaching care/i.test(c.title)) ||
      openList.find((c) => Math.abs(Number(c.price) - 250000) <= 55000);
    return {
      '70K_SENIOR': senior70k ?? FALLBACK_DROPIN_COURSES['70K_SENIOR'],
      '70K_JUNIOR': junior70k ?? FALLBACK_DROPIN_COURSES['70K_JUNIOR'],
      '150K_POS': fixedPos150k ?? FALLBACK_DROPIN_COURSES['150K_POS'],
      '250K_CARE': captainCare250k ?? FALLBACK_DROPIN_COURSES['250K_CARE'],
    };
  }, [scrimmageCourses]);

  const [activeDropInKey, setActiveDropInKey] = useState<DropInPackageKey | null>(null);
  const [initialDropInLevel, setInitialDropInLevel] = useState<'Senior' | 'Junior' | 'Intermediate' | 'Youth' | undefined>(undefined);
  const savedScrollYRef = useRef<number | null>(null);

  const handleOpenDropInBooking = useCallback(
    (pkgKey: DropInPackageKey, levelHint?: 'YOUTH' | 'JUNIOR' | 'SENIOR') => {
      if (typeof window !== 'undefined' && savedScrollYRef.current === null) {
        savedScrollYRef.current = window.scrollY;
      }
      const mappedLevel: 'Senior' | 'Intermediate' | 'Youth' | undefined =
        levelHint === 'SENIOR'
          ? 'Senior'
          : levelHint === 'YOUTH'
            ? 'Youth'
            : levelHint === 'JUNIOR'
              ? 'Intermediate'
              : pkgKey === '70K_SENIOR'
                ? 'Senior'
                : pkgKey === '70K_JUNIOR'
                  ? 'Intermediate'
                  : undefined;
      setInitialDropInLevel(mappedLevel);
      setActiveDropInKey(pkgKey);
    },
    []
  );

  const handleCloseDropInBooking = useCallback(() => {
    setActiveDropInKey(null);
    setInitialDropInLevel(undefined);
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

  const getPriceUnitLabel = useCallback(
    (course: TrainingCourse) => getLocalizedPriceUnitLabel(course, lang),
    [lang]
  );

  const activeDropInCourse = activeDropInKey ? resolvedDropInPackages[activeDropInKey] : null;
  const allModalCourses = useMemo(
    () => (scrimmageCourses.length > 0 ? scrimmageCourses : Object.values(FALLBACK_DROPIN_COURSES)),
    [scrimmageCourses]
  );

  const groupedSchedules = useMemo(() => {
    return SQUAD_ORDER.map((lvl) => ({
      level: lvl,
      theme: getClubScheduleLevelTheme(lvl),
      slots: scheduleSlots.filter((s) => s.targetLevel === lvl || s.targetLevel === 'ALL'),
    }));
  }, [scheduleSlots]);

  const squadDescriptions: Record<'YOUTH' | 'JUNIOR' | 'SENIOR', string> = {
    YOUTH: tr('Đội trẻ & phát triển nền tảng kỹ thuật căn bản, làm quen đội hình 6v6.', 'Youth & fundamental development squad building core 6v6 court skills.'),
    JUNIOR: tr('Trình độ trung cấp (USAV B–BB): nắm luật 6v6, di chuyển vị trí & giữ bóng ổn định.', 'Intermediate tier (USAV B–BB): solid 6v6 rules, positioning & rally consistency.'),
    SENIOR: tr('Trình độ nâng cao (USAV A–Open): thuần thục xoay cầu 5-1, bước 1 & tấn công tốc độ cao.', 'Advanced tier (USAV A–Open): fluent 5-1 tactical rotations & high-tempo play.'),
  };

  const memberPerks: Array<{ text: string; action?: { to: string; label: string } }> = [
    { text: tr('Vào nhóm chat nội bộ: chủ động nắm lịch chơi thực tế hàng tuần & thông tin giải đấu.', 'Join internal squad chat: get real-time weekly session schedules & tournament announcements.') },
    { text: tr('Giữ suất thành viên lâu dài: bận nghỉ 1–2 tháng không chơi vẫn được giữ trong nhóm chat.', 'Keep your group spot: stay in the squad chat even if you take a 1–2 month break.') },
    { text: tr('Ưu tiên hơn khách lẻ ngoài nhóm: ưu tiên đăng ký slot, chọn vị trí sở trường & hỗ trợ khi hủy sát giờ.', 'Priority over non-members: early slot booking, position preference & flexible cancellation support.') },
    {
      text: tr('Lưu Profile & Ảnh cá nhân chính thức trên trang danh sách VĐV của đội.', 'Official Athlete Profile & Photo featured on the club squad roster.'),
      action: { to: '/players', label: tr('Xem danh sách thành viên', 'View Members') },
    },
    {
      text: tr('Giảm giá nội bộ khi mua đồ tại DVA Shop (áo đấu, bóng, bó gối knee pads...).', 'Member-only discounts at DVA Shop (jerseys, balls, knee pads & gear).'),
      action: { to: '/shop', label: tr('Xem Shop', 'Visit Shop') },
    },
    { text: tr('Bảo vệ người mới: nếu buổi đầu chưa đạt mức cơ bản (Newbie không được nhận), hoàn lại 100% phí 100k.', '100% Refund Guarantee if your first-session level is still too new (Newbie) to join a squad.') },
  ];

  const timelineSteps = [
    {
      num: '01',
      badge: tr('BƯỚC 01', 'STEP 01'),
      badgeCls: 'bg-red-500/15 border-red-500/35 text-orange-300',
      nodeCls: 'from-[#B91C1C] to-orange-500 text-white border-orange-300/30',
      tag: tr('Form Đăng Ký Online', 'Online Registration Form'),
      title: tr('Điền form đăng ký thành viên', 'Submit the Member Registration Form'),
      desc: tr(
        'Điền thông tin cá nhân, chỉ số thể hình, vị trí yêu thích và nhóm trình độ dự kiến (Youth / Junior / Senior) để ban điều hành nắm hồ sơ ban đầu của bạn.',
        'Fill in your basic profile, court position, and estimated level (Youth / Junior / Senior) so our captains have your initial athlete info.'
      ),
      extra: (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white text-xs font-black shadow-lg transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>{tr('Mở Form Đăng Ký (/register)', 'Open Registration Form (/register)')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/information/skill-levels"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.10] border border-white/12 text-xs font-bold text-slate-200 hover:text-white transition-colors"
          >
            <span>🇺🇸</span>
            <span>{tr('Tham khảo bảng trình độ USAV', 'Check USAV Skill Levels')}</span>
          </Link>
        </div>
      ),
    },
    {
      num: '02',
      badge: tr('BƯỚC 02', 'STEP 02'),
      badgeCls: 'bg-orange-500/15 border-orange-500/35 text-orange-300',
      nodeCls: 'from-red-600 to-amber-500 text-white border-orange-300/30',
      tag: tr('Email QR 100k · Liên hệ trong 24h', '100k QR Email · Contact within 24h'),
      title: tr('Nhận Email mã QR phí thành viên & Đội trưởng liên hệ qua Zalo / IG', 'Receive Membership QR Email & Captain Contact via Zalo / IG'),
      desc: tr(
        'Ngay sau khi gửi đơn, hệ thống gửi Email xác nhận kèm mã VietQR đóng phí thành viên 100.000đ (1 lần duy nhất). Trong vòng 24 giờ sau khi nộp phí, Đội trưởng sẽ nhắn tin qua Zalo và Instagram để trao đổi kỹ về trình độ và xếp bạn vào 1 trong 3 team.',
        'Right after submitting, you receive an email with the VietQR for the one-time 100,000 VND membership fee. Within 24 hours of payment, a Team Captain will reach out via Zalo and Instagram to discuss your level and place you into 1 of our 3 squads.'
      ),
      extra: (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100">
          <MessageCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-amber-300">{tr('Lưu ý quan trọng trên Zalo:', 'Important Zalo Reminder:')}</strong>{' '}
            {tr(
              'Hãy bật chế độ "Cho phép người lạ nhắn tin / Nhận tin nhắn từ người lạ" trên Zalo để Đội trưởng liên hệ được với bạn ngay trong 24h.',
              'Please enable "Allow messages from strangers" in your Zalo privacy settings so the Team Captain can message you without delay.'
            )}
          </span>
        </div>
      ),
    },
    {
      num: '03',
      badge: tr('BƯỚC 03', 'STEP 03'),
      badgeCls: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
      nodeCls: 'from-orange-500 to-amber-500 text-slate-950 border-amber-200/40',
      tag: tr('Mở đk trước 2 ngày · Hoàn phí rõ ràng', 'Opens 2 Days Ahead · Fair Refund Policy'),
      title: tr('Vào nhóm chat, đăng ký buổi chơi & quy định báo nghỉ', 'Join Squad Chat, Book Sessions & Cancellation Rules'),
      desc: tr(
        'Trong nhóm chat, trước mỗi buổi chơi 2 ngày, Đội trưởng sẽ mở đăng ký cho các thành viên, chia sẵn đội hình cân bằng và gửi danh sách lên nhóm trước giờ bóng lăn.',
        'Inside the squad chat, 2 days before each session, the Team Captain opens sign-ups, balances lineups, and posts the match roster ahead of game time.'
      ),
      extra: (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-emerald-500/[0.08] border border-emerald-500/30 p-3.5 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-emerald-300 block">{tr('Báo nghỉ trước ≥ 3 tiếng', 'Cancel ≥ 3 Hours Before Start')}</strong>
              <span className="text-slate-300">{tr('Được hoàn lại 100% phí buổi chơi đã đóng.', 'Receive a 100% refund/credit of your session fee.')}</span>
            </div>
          </div>
          <div className="rounded-2xl bg-orange-500/[0.08] border border-orange-500/30 p-3.5 flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-orange-300 block">{tr('Báo nghỉ sát giờ (< 3 tiếng)', 'Late Cancel (< 3 Hours Before Start)')}</strong>
              <span className="text-slate-300">{tr('Hoàn lại 50% phí buổi chơi (do sân & đội hình đã chốt).', 'Receive a 50% refund (court & lineups are already locked).')}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      num: '04',
      badge: tr('BƯỚC 04', 'STEP 04'),
      badgeCls: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
      nodeCls: 'from-sky-500 to-cyan-400 text-slate-950 border-sky-200/40',
      tag: tr('Đóng phí trước 6h · Check-in & Tiện ích sân', 'Pay 6h Ahead · Check-in & Amenities'),
      title: tr('Hướng dẫn buổi đầu, đóng phí trước 6 tiếng & tiện ích khi Check-in tại sân', 'First-Session Guidance, Pay 6h Ahead & On-Site Check-in Amenities'),
      desc: tr(
        'Ở buổi đầu tiên, Đội trưởng sẽ gửi hướng dẫn đường đi vào sân 155 Trường Chinh chi tiết và cách đóng phí buổi chơi (thường hoàn tất trước giờ chơi 6 tiếng).',
        'For your first session, the Team Captain sends detailed directions to 155 Truong Chinh Arena and session payment instructions (typically settled 6 hours before play).'
      ),
      extra: (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#080B12] border border-white/[0.08] p-3 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5"><Footprints className="w-3.5 h-3.5 text-orange-400" /><span>{tr('Giày sân trong nhà', 'Indoor Court Shoes')}</span></div>
              <p className="text-slate-400 text-[11px] leading-relaxed">{tr('Đế cao su sạch (non-marking) bảo vệ thảm Taraflex & chống lật cổ chân.', 'Clean non-marking soles to protect Taraflex flooring & prevent injuries.')}</p>
            </div>
            <div className="rounded-2xl bg-[#080B12] border border-white/[0.08] p-3 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-amber-400" /><span>{tr('Đến sớm 10–15 phút', 'Arrive 10–15m Early')}</span></div>
              <p className="text-slate-400 text-[11px] leading-relaxed">{tr('Gặp Đội trưởng điểm danh, làm quen đội và chuẩn bị vào 15p khởi động đầu giờ.', 'Meet your Team Captain, check in & get ready for the 15-minute opening warm-up.')}</p>
            </div>
            <div className="rounded-2xl bg-[#080B12] border border-white/[0.08] p-3 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5"><Utensils className="w-3.5 h-3.5 text-emerald-400" /><span>{tr('Ăn nhẹ trước 60–90p', 'Light Meal 60–90m Ahead')}</span></div>
              <p className="text-slate-400 text-[11px] leading-relaxed">{tr('Tránh để bụng đói hoặc ăn quá no sát giờ bật nhảy cường độ cao.', 'Avoid playing on an empty stomach or eating heavily right before jumping.')}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#080B12] border border-sky-500/25 p-3.5 space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-sky-300 block">
              {tr('Tiện ích có sẵn tại sân khi đến Check-in:', 'On-Site Arena Amenities Upon Check-in:')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px] text-slate-300">
              {[
                tr('Máy lọc nước uống ngay tại sân (tiện tiếp nước bình cá nhân).', 'On-site drinking water dispenser (bring your bottle for free refills).'),
                tr('Nhà vệ sinh sạch sẽ & phòng thay đồ nhỏ ngay khu vực sân.', 'Restrooms & a compact changing room right beside the court.'),
                tr('Hệ thống quạt công nghiệp bố trí thoáng mát quanh sân.', 'Industrial cooling fans surrounding the court perimeter.'),
                tr('Khu tạ nhỏ bên sân nếu bạn muốn tập thể lực bổ trợ thêm.', 'Basic free weights courtside if you want extra strength work.'),
                tr('Căng tin bán nước đóng chai và một số đồ ăn nhanh tiện lợi.', 'On-site canteen selling bottled drinks and quick snacks.'),
              ].map((amenity) => (
                <div key={amenity} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">{amenity}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      num: '05',
      badge: tr('BƯỚC 05', 'STEP 05'),
      badgeCls: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
      nodeCls: 'from-purple-500 to-indigo-500 text-white border-purple-300/30',
      tag: tr('Duyệt chính thức · Điều chỉnh Level · Hoàn 100k Newbie', 'Official Approval · Level Match · Newbie Refund'),
      title: tr('Đánh giá sau buổi đầu & xếp đúng nhóm trình độ', 'Post-Session Review, Level Placement & Newbie Refund Guarantee'),
      desc: tr(
        'Sau buổi chơi đầu tiên, Đội trưởng sẽ gửi Email duyệt chính thức bạn vào đội. Nếu level của bạn cao hơn hoặc chưa đồng đều với nhóm hiện tại, Đội trưởng sẽ gợi ý chuyển sang team cao hơn hoặc thấp hơn để bạn chơi thoải mái nhất.',
        'After your debut session, the Team Captain sends an official approval email. If your level is higher or lower than the group pace, the Captain will recommend moving up or down so rallies stay enjoyable for everyone.'
      ),
      extra: (
        <div className="rounded-2xl bg-[#080B12] border border-sky-500/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
            <RefreshCcw className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <p className="text-slate-300 leading-relaxed">
              <strong className="text-white">{tr('Trường hợp Newbie (mới chơi chưa nắm cơ bản):', 'For Complete Newbies (still learning basics):')}</strong>{' '}
              {tr(
                'Rất tiếc CLB chưa thể nhận vào đội đấu tập ngay và sẽ hoàn lại 100% phí thành viên 100.000đ ban đầu. Bạn có thể tham gia các lớp tập kỹ thuật cơ bản trước khi quay lại.',
                'If you are not yet ready for squad gameplay, we unfortunately cannot admit you yet and will refund 100% of your 100,000 VND membership fee. You are welcome to join our beginner training classes first.'
              )}
            </p>
          </div>
          <Link to="/services/training-scrimmage" className="px-3.5 py-2 rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-bold whitespace-nowrap transition-colors">
            {tr('Xem lớp cơ bản →', 'Beginner Classes →')}
          </Link>
        </div>
      ),
    },
    {
      num: '06',
      badge: tr('BƯỚC 06', 'STEP 06'),
      badgeCls: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
      nodeCls: 'from-emerald-500 to-teal-500 text-slate-950 border-emerald-200/40',
      cardBorder: 'border-emerald-500/25',
      tag: tr('Lắng nghe & Gắn kết lâu dài', 'Open Feedback & Community'),
      title: tr('Chia sẻ & đề xuất trực tiếp cùng Đội trưởng sau mỗi buổi chơi', 'Share Feedback & Wishes Openly with Your Team Captain'),
      desc: tr(
        'Sau mỗi buổi chơi, bạn hoàn toàn thoải mái nhắn trao đổi với Đội trưởng về cảm nhận buổi đấu, vị trí mong muốn thử sức hoặc bất kỳ đề xuất nào để xây dựng tập thể vui và chất lượng hơn.',
        'After any session, feel free to chat openly with your Team Captain about match quality, positions you want to try, or ideas to make the club experience even better.'
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#07090F] text-white py-10 sm:py-12 overflow-x-clip">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        {/* Top Bar: Breadcrumb + Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
            <Link to="/information" className="hover:text-white transition-colors font-semibold">{tr('Thông tin', 'Information')}</Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-orange-400 font-bold">{tr('Quy trình tham gia', 'How to Join')}</span>
          </nav>

          <div role="group" aria-label="Language switcher" className="inline-flex items-center p-1 rounded-full bg-[#0E131F] border border-white/12 shadow-lg">
            {(['vi', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => selectLang(code)}
                aria-pressed={lang === code}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  lang === code ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {code === 'vi' ? '🇻🇳 Tiếng Việt' : '🇺🇸 English'}
              </button>
            ))}
          </div>
        </div>

        {/* 1. HERO + INTERACTIVE ZOOMABLE ARENA MAP */}
        <section className="relative overflow-hidden rounded-3xl bg-[#0D111A] border border-orange-500/25 p-6 sm:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          <div className="hidden md:block absolute -top-24 -right-24 w-80 h-80 bg-red-600/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-7 space-y-4 sm:space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-300 text-[11px] font-bold uppercase tracking-wider">
                  <Compass className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span>{tr('Quy Trình Thành Viên & Sinh Hoạt CLB', 'Club Membership & Session Guide')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                  <HeartHandshake className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{tr('Hòa đồng · Vui vẻ · Không kèo cọt', 'Friendly · Inclusive · Zero Gambling')}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-[38px] font-black text-white font-heading tracking-tight leading-tight">
                {tr('Hướng Dẫn Tham Gia & Đến Chơi Tại CLB Bóng Chuyền DVA', 'How to Join & Play at DVA Volleyball Club')}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {tr(
                  'Tổng hợp đầy đủ lịch sinh hoạt 3 đội Youth / Junior / Senior, quyền lợi phí thành viên 100k đóng 1 lần duy nhất, cơ cấu phí buổi chơi (70k luân phiên vị trí / 150k ưu tiên vị trí) và quy trình 6 bước thực tế cùng Đội trưởng.',
                  'Complete overview of live Youth / Junior / Senior schedules, one-time 100k membership perks, session fees (70k rotating positions / 150k priority position), and our 6-step onboarding with Team Captains.'
                )}
              </p>

              <div className="rounded-2xl bg-[#080B12] border border-white/10 px-4 py-3 text-xs flex items-start sm:items-center gap-2.5">
                <MapPin className="w-4 h-4 text-orange-400 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">{tr('Địa điểm cụm sân chính thức', 'Official Court Location')}</span>
                  <strong className="text-white font-bold">{tr('Nhà thi đấu BTL Thông Tin — 155 Trường Chinh, Thanh Xuân, Hà Nội', 'BTL Thong Tin — 155 Truong Chinh, Thanh Xuan, Hanoi')}</strong>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <div className="w-full h-56 sm:h-64 rounded-2xl border border-white/15 bg-[#080B12] p-1 overflow-hidden relative shadow-inner">
                <a
                  href="https://maps.google.com/?q=155+Truong+Chinh+Thanh+Xuan+Hanoi"
                  target="_blank"
                  rel="noreferrer"
                  className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0B0D12]/90 border border-white/20 hover:bg-white/15 text-[11px] font-bold text-white transition-colors"
                >
                  <span>{tr('Mở trong Maps', 'Open in Maps')}</span>
                  <ExternalLink className="w-3 h-3 text-orange-400" />
                </a>
                <iframe
                  title="DVA Sports Arena Location"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3579.4279507469305!2d105.8314439750799!3d20.995316580645632!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3135ac636fc82dd9%3A0xddf37bc4f391daff!2zTmjDoCB0aGkgxJHhuqV1IELDs25nIGNodXnhu4FuIFRow7RuZyBUaW4!5e1!3m2!1svi!2s!4v1792692619456!5m2!1svi!2s"
                  width="100%"
                  height="100%"
                  className="rounded-xl"
                  style={{ border: 0 }}
                  allowFullScreen={false}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                {tr('Bản đồ tương tác (hỗ trợ kéo & phóng to/thu nhỏ) · 155 Trường Chinh', 'Interactive zoomable map · 155 Truong Chinh, Thanh Xuan, Hanoi')}
              </p>
            </div>
          </div>
        </section>

        {/* 2. OFFICIAL WEEKLY SCHEDULE BY GROUP: YOUTH · JUNIOR · SENIOR */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-orange-400">
                <Calendar className="w-3.5 h-3.5" />
                <span>{tr('Lịch Sinh Hoạt Cố Định Hàng Tuần', 'Official Weekly Club Schedule')}</span>
              </span>
              <h2 className="text-xl sm:text-2xl font-black font-heading text-white">
                {tr('Khung Giờ Sinh Hoạt 3 Nhóm: Youth · Junior · Senior', 'Weekly Play Schedule: Youth · Junior · Senior')}
              </h2>
            </div>
            <Link to="/players" className="text-xs font-bold text-orange-300 hover:text-white inline-flex items-center gap-1 transition-colors">
              <span>{tr('Xem danh sách VĐV 3 đội', 'View 3 Squad Rosters')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {groupedSchedules.map(({ level, theme, slots }) => {
              const lvlKey = level as 'YOUTH' | 'JUNIOR' | 'SENIOR';
              return (
                <div key={level} className="rounded-3xl bg-[#0D111A] border border-white/10 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${theme.badgeClass}`}>
                        {isVi ? theme.labelVi : theme.labelEn}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{squadDescriptions[lvlKey]}</p>

                    <div className="space-y-2 pt-1">
                      {slots.length === 0 ? (
                        <div className="rounded-2xl bg-[#080B12] border border-white/[0.06] p-3 text-xs text-slate-400">
                          {tr('Lịch đang được cập nhật theo tuần trong nhóm chat CLB.', 'Schedule updated weekly inside the squad chat.')}
                        </div>
                      ) : (
                        slots.map((slot) => {
                          const { sessionDay, activity, courtAllocation } = getLocalizedClubScheduleSlot(slot, isVi);
                          const { dayLabel, timeLabel } = splitSessionDayTime(sessionDay);
                          return (
                            <div key={slot.id} className="rounded-2xl bg-[#080B12] border border-white/[0.08] p-3.5 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <strong className={`text-xs font-bold ${theme.dayTextClass}`}>{dayLabel}</strong>
                                {timeLabel && (
                                  <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 font-mono text-[11px] font-bold text-white shrink-0">
                                    {timeLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dotClass}`} />
                                <span>{activity}</span>
                              </div>
                              <div className="text-[11px] text-slate-400">{courtAllocation}</div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. TRANSPARENT FEE STRUCTURE & MEMBER PERKS */}
        <section className="space-y-5">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-orange-400">
              <QrCode className="w-3.5 h-3.5" />
              <span>{tr('Chi Phí Minh Bạch · Đi Buổi Nào Đóng Buổi Đó', 'Transparent Fees · Pay As You Play')}</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-white">
              {tr('Phí Thành Viên, Phí Mỗi Buổi Chơi & Các Gói Tập Luyện', 'Membership Fee, Per-Session Rates & Training Packages')}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Card A: 100k One-time Membership Fee (5 cols) */}
            <div className="lg:col-span-5 rounded-3xl bg-gradient-to-b from-[#17121E] to-[#0D111A] border border-orange-500/40 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-black uppercase tracking-wider">
                    {tr('Đóng 1 Lần Duy Nhất', 'One-Time Only')}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                    {tr('Hoàn 100% nếu Newbie', 'Newbie Refundable')}
                  </span>
                </div>
                <div>
                  <h3 className="font-heading font-black text-base sm:text-lg text-white">
                    {tr('Phí Gia Nhập Thành Viên CLB', 'Official Club Membership Fee')}
                  </h3>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="font-heading font-black text-3xl text-orange-400 tabular-nums">100.000đ</span>
                    <span className="text-xs text-slate-400 font-semibold">{tr('/ trọn đời thành viên', '/ one-time entry')}</span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-200 border-t border-white/10 pt-3.5">
                  {memberPerks.map((perk) => (
                    <li key={perk.text} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">
                        {perk.text}
                        {perk.action && (
                          <Link
                            to={perk.action.to}
                            className="ml-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 hover:text-white text-[11px] font-bold transition-colors align-middle whitespace-nowrap"
                          >
                            <span>{perk.action.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Card B & C: Session Fees (70k vs 150k) + Training Packages (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Per-session Matchplay: 70k vs 150k */}
              <div className="rounded-3xl bg-[#0D111A] border border-white/10 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading font-black text-base sm:text-lg text-white">
                    {tr('Phí Mỗi Buổi Chơi Trong Đội (Đi buổi nào đóng buổi đó)', 'Per-Session Matchplay Fee (Pay Only When You Join)')}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-bold text-slate-300">
                    {tr('5–6 Set / Buổi', '5–6 Sets / Session')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#080B12] border border-emerald-500/30 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">{tr('Gói Cơ Bản (Phổ biến)', 'Standard Pass')}</span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-heading font-black text-2xl text-white tabular-nums">70.000đ</span>
                      <span className="text-xs text-slate-400">{tr('/ buổi', '/ session')}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {tr(
                        'Mỗi set bạn sẽ luân phiên chơi 1 vị trí khác nhau (VD: Set 1 Chủ công → Set 2 Phụ công → Đối chuyền → Libero...). Ai cũng xoay vòng random công bằng như nhau.',
                        'Rotate fairly through a different position each set (e.g. Set 1 Outside Hitter → Set 2 Middle Blocker → Opposite → Libero...). Everyone rotates equally.'
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#080B12] border border-amber-500/35 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-400" />
                        <span>{tr('Gói Ưu Tiên Vị Trí', 'Priority Position Pass')}</span>
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-heading font-black text-2xl text-amber-300 tabular-nums">150.000đ</span>
                      <span className="text-xs text-slate-400">{tr('/ buổi', '/ session')}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {tr(
                        'Dành cho bạn muốn được ưu tiên giữ cố định vị trí nhiều người muốn đánh (như Chủ công / OH) xuyên suốt cả buổi gồm 5–6 set đấu.',
                        'Ideal if you want priority lock on high-demand positions (such as Outside Hitter / OH) across all 5–6 sets of the session.'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Training Packages Summary */}
              <div className="rounded-3xl bg-[#0D111A] border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-sky-400 shrink-0" />
                    <h3 className="font-heading font-black text-sm sm:text-base text-white">
                      {tr('Các Gói Tập Luyện Kỹ Thuật (Tùy theo nhu cầu)', 'Skill Training Packages (Tailored to Your Needs)')}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {tr(
                      '• Học theo lớp tập trung: khoảng ~100.000đ / buổi.  • Học kèm riêng 1 sân: 500.000đ / buổi (nhận tối thiểu từ 2 người — nhóm càng đông chia ra càng rẻ).',
                      '• Group classes: ~100,000 VND / session.  • Private court coaching: 500,000 VND / session (minimum 2 learners — the larger your group, the lower the cost per person).'
                    )}
                  </p>
                </div>
                <Link
                  to="/services/training-scrimmage"
                  className="px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-orange-300 hover:text-white inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>{tr('Xem các gói tập', 'View Training')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3A-DROPIN. CHƠI VÃNG LAI / DROP-IN OPEN SCRIMMAGE EXPERIENCE (COLLAPSIBLE CARD) */}
        <section
          id="drop-in-scrimmage"
          className="rounded-3xl bg-white/[0.03] border border-white/[0.08] p-5 sm:p-8 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
        >
          {/* Phần luôn hiển thị (Always visible summary) */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-black uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{tr('KHÔNG CẦN GIA NHẬP CLB CHÍNH THỨC', 'NO OFFICIAL MEMBERSHIP REQUIRED')}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 font-mono text-[11px] font-bold text-orange-300">
                70k • 150k • 250k / {tr('buổi', 'session')}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black font-heading text-white">
              {tr('Chơi Vãng Lai Trải Nghiệm (Drop-in Open Scrimmage)', 'Drop-in Open Scrimmage Experience (Single-Session Pass)')}
            </h2>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-4xl">
              {isVi ? (
                <>
                  Nếu bạn chỉ muốn <strong className="text-white">chơi vãng lai trải nghiệm</strong> mà chưa muốn gia nhập CLB chính thức, bạn chỉ cần đăng ký <strong className="text-white">gói theo buổi</strong> với mức tối thiểu{' '}
                  <strong className="text-emerald-300 font-mono">70.000đ / buổi</strong>. Nếu muốn nhiều quyền ưu tiên và tiện ích hơn, bạn có thể chọn gói{' '}
                  <strong className="text-amber-300 font-mono">150.000đ</strong> hoặc{' '}
                  <strong className="text-orange-300 font-mono">250.000đ</strong> tùy nhu cầu.
                </>
              ) : (
                <>
                  If you just want to <strong className="text-white">drop in and experience a session</strong> without officially joining the club, simply book a <strong className="text-white">single-session pass</strong> starting at{' '}
                  <strong className="text-emerald-300 font-mono">70,000 VND / session</strong>. For extra priority and perks, you can upgrade to the{' '}
                  <strong className="text-amber-300 font-mono">150,000 VND</strong> or{' '}
                  <strong className="text-orange-300 font-mono">250,000 VND</strong> tier.
                </>
              )}
            </p>

            {/* Nút Toggle Xem thêm / Thu gọn ngay bên dưới đoạn mô tả */}
            <div className="pt-0.5">
              <button
                type="button"
                aria-expanded={isDropInExpanded}
                aria-controls="drop-in-expanded-panel"
                onClick={() => setIsDropInExpanded((prev) => !prev)}
                className="px-4 py-2.5 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 rounded-xl text-orange-300 hover:text-orange-200 font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-all cursor-pointer select-none"
              >
                <span>{isDropInExpanded ? tr('Thu gọn ▴', 'Show less ▴') : tr('Xem thêm ▾', 'Read more ▾')}</span>
              </button>
            </div>
          </div>

          {/* Phần nội dung mở rộng (ẩn mặc định khi isDropInExpanded === false, chuyển động mượt không giật layout) */}
          <div
            id="drop-in-expanded-panel"
            aria-hidden={!isDropInExpanded}
            className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${
              isDropInExpanded
                ? 'grid-rows-[1fr] opacity-100 mt-6'
                : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden space-y-6">
              {/* 1. Callout Lưu ý Slot (Max 21) & Hoàn tiền + Liên hệ Đội trưởng */}
              <div className="rounded-2xl bg-amber-500/[0.07] border border-amber-500/30 p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-300 text-xs sm:text-sm">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {tr(
                      'Lưu Ý Quan Trọng Về Slot Vãng Lai (Tối Đa 21 Người / Buổi) & Hoàn Tiền',
                      'Important Waitlist Cap (Max 21 Players / Session) & Full Refund Policy'
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-200 leading-relaxed">
                  <div className="rounded-xl bg-black/25 border border-white/[0.07] p-3.5 space-y-1.5">
                    <div className="flex items-start gap-2">
                      <Users className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-white">{tr('Tối đa 21 người / buổi:', 'Max 21 players / session:')}</strong>{' '}
                        {tr(
                          'Thành viên nội bộ luôn được ưu tiên trước, nên khách vãng lai sẽ nằm trong danh sách chờ (waitlist).',
                          'Official club members always get priority slots, so drop-in guests are placed on the waitlist.'
                        )}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <RefreshCcw className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-emerald-300">{tr('Hoàn tiền đầy đủ khi hết slot:', '100% full refund if full:')}</strong>{' '}
                        {tr(
                          'Nếu bạn đăng ký rơi vào vị trí thứ 22 trở đi (hết slot), bạn sẽ không tham gia được buổi đó và Đội trưởng sẽ hoàn tiền lại đầy đủ.',
                          'If your registration lands at spot #22 or later (session full), you will not join that session and the Team Captain will refund 100% of your payment.'
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/25 border border-white/[0.07] p-3.5 space-y-2">
                    <p className="text-slate-200">
                      <strong className="text-orange-300">{tr('Liên hệ sớm tránh hết chỗ sát giờ:', 'Message early before slots fill up:')}</strong>{' '}
                      {tr(
                        'Sát giờ chơi thường đã kín slot, hãy nhắn sớm cho Đội trưởng để kiểm tra chỗ trống và thanh toán nhanh:',
                        'Sessions usually fill up close to game time — message the Team Captain early to check open spots and confirm payment:'
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href="https://zalo.me/0768299329"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-bold text-[11px] transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-sky-300" />
                        <span>Zalo: 0768 299 329 (Quốc Duy)</span>
                      </a>
                      <a
                        href="https://instagram.com/_nathan.hq_"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-500/15 hover:bg-pink-500/25 border border-pink-400/35 text-pink-200 font-bold text-[11px] transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-pink-300" />
                        <span>IG: @_nathan.hq_ (Nathan Hoang)</span>
                      </a>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {tr(
                        '✓ Khi còn trống slot và xác nhận thanh toán xong, Đội trưởng sẽ gửi thông tin chi tiết buổi tập và hướng dẫn đường vào sân (155 Trường Chinh).',
                        '✓ Once an open slot and payment are confirmed, the Team Captain sends full session details and entrance directions to 155 Truong Chinh.'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Bảng / Lưới So Sánh Tiện Ích 3 Gói Vãng Lai (70k vs 150k vs 250k) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-black text-sm sm:text-base text-white">
                      {tr(
                        'So Sánh Quyền Lợi & Tiện Ích 3 Gói Vãng Lai (70k • 150k • 250k)',
                        'Compare Perks Across 3 Drop-in Tiers (70k • 150k • 250k)'
                      )}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                      {tr(
                        'Dữ liệu quyền lợi thực tế từ hệ thống gói đấu tập DVA — bấm trực tiếp vào gói phù hợp để mở biểu mẫu đặt chỗ.',
                        'Actual inclusions from DVA published scrimmage packages — tap any package to jump straight to booking.'
                      )}
                    </p>
                  </div>
                </div>

                {/* Desktop Side-by-Side Comparison Matrix (lg+) */}
                <div className="hidden lg:block rounded-2xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-black/30">
                        <th className="p-4 w-[22%] font-heading font-bold text-slate-300">
                          {tr('Hạng mục quyền lợi', 'Package Benefit')}
                        </th>
                        <th className="p-4 w-[26%] border-l border-white/[0.08] align-top">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                            {tr('Gói 70k · Tiêu chuẩn', '70k · Standard Drop-in')}
                          </span>
                          <div className="font-heading font-black text-lg text-white mt-1 font-mono">
                            70.000đ <span className="text-xs font-sans font-normal text-slate-400">/ {tr('buổi', 'session')}</span>
                          </div>
                          <div className="text-[11px] text-emerald-200/90 font-semibold mt-0.5">
                            Open Scrimmage Matchplay (Senior / Junior)
                          </div>
                        </th>
                        <th className="p-4 w-[26%] border-l border-white/[0.08] align-top bg-amber-500/[0.03]">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                            {tr('Gói 150k · Cố định vị trí', '150k · Fixed Position')}
                          </span>
                          <div className="font-heading font-black text-lg text-amber-300 mt-1 font-mono">
                            150.000đ <span className="text-xs font-sans font-normal text-slate-400">/ {tr('buổi', 'session')}</span>
                          </div>
                          <div className="text-[11px] text-amber-200/90 font-semibold mt-0.5">
                            Scrimmage + Fixed Position
                          </div>
                        </th>
                        <th className="p-4 w-[26%] border-l border-white/[0.08] align-top bg-orange-500/[0.04]">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 text-[10px] font-black uppercase tracking-wider">
                            {tr('Gói 250k · Captain Care', '250k · Captain Care')}
                          </span>
                          <div className="font-heading font-black text-lg text-orange-300 mt-1 font-mono">
                            250.000đ <span className="text-xs font-sans font-normal text-slate-400">/ {tr('buổi', 'session')}</span>
                          </div>
                          <div className="text-[11px] text-orange-200/90 font-semibold mt-0.5">
                            Scrimmage + Position + Captain Care
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-slate-200">
                      <tr>
                        <td className="p-3.5 font-semibold text-slate-300">{tr('Thời lượng & Sân bóng', 'Court & Duration')}</td>
                        <td className="p-3.5 border-l border-white/[0.06]">{tr('2.5–3h đấu tập (5–6 set), sân thảm Taraflex & bóng Mikasa V200W', '2.5–3h matchplay (5–6 sets), Taraflex court & Mikasa V200W')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-amber-500/[0.02]">{tr('2.5h đấu tập chuyên vị trí, sân thảm Taraflex & bóng Mikasa V200W', '2.5h position-specific matchplay on FIVB Taraflex court')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-orange-500/[0.03]">{tr('2.5h đấu tập trọn gói trên sân thảm Taraflex & bóng Mikasa V200W', '2.5h premier matchplay on FIVB Taraflex court')}</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-semibold text-slate-300">{tr('Vị trí thi đấu trên sân', 'Court Position')}</td>
                        <td className="p-3.5 border-l border-white/[0.06]">{tr('Chia đội cân bằng & luân phiên đổi vị trí công bằng mỗi set', 'Balanced team draw with fair set-by-set position rotation')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-amber-500/[0.02] font-semibold text-amber-200">{tr('Khóa cố định 100% vị trí sở trường (OH / OP / MB / S / L) suốt buổi', '100% locked primary position (OH / OP / MB / S / L) all session')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-orange-500/[0.03] font-semibold text-orange-200">{tr('Khóa cố định 100% vị trí sở trường (OH / OP / MB / S / L) suốt buổi', '100% locked primary position (OH / OP / MB / S / L) all session')}</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-semibold text-slate-300">{tr('Đội hình & Khởi động', 'Tactical Setup & Warm-up')}</td>
                        <td className="p-3.5 border-l border-white/[0.06]">{tr('Khởi động chung; Senior đánh 5-1, Junior giao lưu 6v6 cơ bản', 'Group warm-up; Senior runs 5-1, Junior runs balanced 6v6')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-amber-500/[0.02]">{tr('Khởi động đập biên/phòng thủ chuyên biệt, xoay cầu 5-1 / 6-2 & phân phối bóng đều', 'Specialist hitting/defense warm-up, 5-1 / 6-2 rotations & even sets')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-orange-500/[0.03]">{tr('Khởi động chuyên biệt, sơ đồ 5-1 / 6-2 chuẩn & đọc chắn chuyển trạng thái', 'Biomechanics warm-up, tactical 5-1 / 6-2 transitions & block reading')}</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-semibold text-slate-300">{tr('Kèm kỹ thuật & Hậu kiểm', 'Live Coaching & Feedback')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] text-slate-400">{tr('Chưa bao gồm kèm sửa kỹ thuật riêng (tự do giao lưu thực chiến)', 'Self-directed friendly matchplay (no dedicated technique coaching)')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-amber-500/[0.02]">{tr('Nhắc vị trí xoay cầu 1–6 & góp ý vị trí cá nhân', 'Rotation 1–6 positioning briefing & positional cues')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-orange-500/[0.03] font-semibold text-white">{tr('Đội trưởng / HLV kèm sát từng pha bóng, chỉnh đà đập – cổ tay – bọc lót & gửi đánh giá/bài tập riêng cuối buổi', 'Dedicated Captain / Senior Coach live rally corrections + post-session diagnostic & drills')}</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-semibold text-slate-300">{tr('Nước uống bổ sung năng lượng', 'Hydration & Energy')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] text-slate-400">{tr('Máy lọc nước uống miễn phí tại sân', 'Free on-site drinking water dispenser')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-amber-500/[0.02] text-slate-400">{tr('Máy lọc nước uống miễn phí tại sân', 'Free on-site drinking water dispenser')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-orange-500/[0.03] font-semibold text-orange-200">{tr('+ 1 chai nước Pocari giữ năng lượng', '+ 1 bottle of Pocari Sweat to stay energized')}</td>
                      </tr>
                      <tr className="bg-black/25">
                        <td className="p-3.5 font-bold text-white">{tr('Đăng ký ngay tại trang này', 'Instant In-Page Booking')}</td>
                        <td className="p-3.5 border-l border-white/[0.06] space-y-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDropInBooking('70K_SENIOR', 'SENIOR')}
                            className="w-full px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-bold text-[11px] flex items-center justify-between gap-1.5 transition-colors cursor-pointer text-left"
                          >
                            <span>Open Scrimmage Matchplay (Senior)</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDropInBooking('70K_JUNIOR', 'JUNIOR')}
                            className="w-full px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-bold text-[11px] flex items-center justify-between gap-1.5 transition-colors cursor-pointer text-left"
                          >
                            <span>Open Scrimmage Matchplay (Junior)</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-amber-500/[0.02] align-middle">
                          <button
                            type="button"
                            onClick={() => handleOpenDropInBooking('150K_POS')}
                            className="w-full px-3 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-[11px] flex items-center justify-between gap-1.5 transition-colors cursor-pointer text-left"
                          >
                            <span>Scrimmage + Fixed Position</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </td>
                        <td className="p-3.5 border-l border-white/[0.06] bg-orange-500/[0.03] align-middle">
                          <button
                            type="button"
                            onClick={() => handleOpenDropInBooking('250K_CARE')}
                            className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-red-600/80 to-orange-500/85 hover:brightness-110 border border-orange-400/45 text-white font-bold text-[11px] flex items-center justify-between gap-1.5 transition-all shadow cursor-pointer text-left"
                          >
                            <span>Scrimmage + Position + Captain Care</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Mobile & Tablet Responsive Comparison Cards (< lg, optimized for 375px–430px with zero horizontal overflow) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:hidden">
                  {/* 70k Card */}
                  <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 flex flex-col justify-between gap-3.5">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                          {tr('Gói 70k · Tiêu chuẩn', '70k · Standard')}
                        </span>
                        <span className="font-mono font-black text-base text-white">70.000đ<span className="text-[11px] font-sans font-normal text-slate-400">/{tr('buổi', 'sess')}</span></span>
                      </div>
                      <div className="font-heading font-bold text-xs text-emerald-200">
                        Open Scrimmage Matchplay (Senior / Junior)
                      </div>
                      <ul className="space-y-1.5 text-[11.5px] text-slate-200 pt-1 border-t border-white/[0.07]">
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>{tr('2.5–3h đấu tập thực chiến (5–6 set), sân thảm Taraflex & bóng Mikasa V200W', '2.5–3h matchplay on FIVB Taraflex & Mikasa V200W')}</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>{tr('Chia đội cân bằng, luân phiên đổi vị trí công bằng qua từng set', 'Balanced teams, fair set-by-set position rotation')}</span></li>
                      </ul>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
                      <button
                        type="button"
                        onClick={() => handleOpenDropInBooking('70K_SENIOR', 'SENIOR')}
                        className="w-full px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-bold text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                      >
                        <span className="truncate">Open Scrimmage Matchplay (Senior)</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDropInBooking('70K_JUNIOR', 'JUNIOR')}
                        className="w-full px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-bold text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                      >
                        <span className="truncate">Open Scrimmage Matchplay (Junior)</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>

                  {/* 150k Card */}
                  <div className="rounded-2xl bg-white/[0.03] border border-amber-500/30 p-4 flex flex-col justify-between gap-3.5">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                          {tr('Gói 150k · Ưu tiên vị trí', '150k · Fixed Position')}
                        </span>
                        <span className="font-mono font-black text-base text-amber-300">150.000đ<span className="text-[11px] font-sans font-normal text-slate-400">/{tr('buổi', 'sess')}</span></span>
                      </div>
                      <div className="font-heading font-bold text-xs text-amber-200">
                        Scrimmage + Fixed Position
                      </div>
                      <ul className="space-y-1.5 text-[11.5px] text-slate-200 pt-1 border-t border-white/[0.07]">
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" /><span>{tr('Khóa cố định 100% vị trí sở trường (OH / OP / MB / S / L) suốt buổi', '100% locked specialist position (OH / OP / MB / S / L)')}</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" /><span>{tr('Vận hành đội hình 5-1 / 6-2 bài bản & phân phối bóng đồng đều', 'Structured 5-1 / 6-2 rotations & even setter distribution')}</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" /><span>{tr('Khởi động đập biên & phòng thủ chuyên biệt theo vị trí', 'Pre-match specialist hitting lines & positional warm-up')}</span></li>
                      </ul>
                    </div>
                    <div className="pt-2 border-t border-white/[0.07]">
                      <button
                        type="button"
                        onClick={() => handleOpenDropInBooking('150K_POS')}
                        className="w-full px-3 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-[11.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                      >
                        <span className="truncate">Scrimmage + Fixed Position</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>

                  {/* 250k Card */}
                  <div className="rounded-2xl bg-white/[0.03] border border-orange-500/40 p-4 flex flex-col justify-between gap-3.5">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 text-[10px] font-black uppercase tracking-wider">
                          {tr('Gói 250k · Captain Care', '250k · Captain Care')}
                        </span>
                        <span className="font-mono font-black text-base text-orange-300">250.000đ<span className="text-[11px] font-sans font-normal text-slate-400">/{tr('buổi', 'sess')}</span></span>
                      </div>
                      <div className="font-heading font-bold text-xs text-orange-200">
                        Scrimmage + Position + Captain Care
                      </div>
                      <ul className="space-y-1.5 text-[11.5px] text-slate-200 pt-1 border-t border-white/[0.07]">
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" /><span>{tr('Bao gồm toàn bộ quyền lợi cố định vị trí của gói 150k', 'Includes 100% locked specialist position & 5-1 / 6-2 setup')}</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" /><span>{tr('Đội trưởng / HLV theo sát 100% buổi chơi, chỉnh nhịp đà – gập cổ tay – bọc lót ngay trên sân', 'Dedicated Captain / Senior Coach live rally-by-rally corrections')}</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" /><span>{tr('Nhận đánh giá kỹ thuật cá nhân & bài tập khắc phục riêng cuối buổi', 'Post-session personalized diagnostic feedback & homework drills')}</span></li>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" /><span className="font-semibold text-orange-200">{tr('+ 1 chai nước Pocari giữ năng lượng', '+ 1 bottle of Pocari Sweat to stay energized')}</span></li>
                      </ul>
                    </div>
                    <div className="pt-2 border-t border-white/[0.07]">
                      <button
                        type="button"
                        onClick={() => handleOpenDropInBooking('250K_CARE')}
                        className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-red-600/80 to-orange-500/85 hover:brightness-110 border border-orange-400/45 text-white font-bold text-[11.5px] flex items-center justify-between gap-2 transition-all shadow cursor-pointer text-left"
                      >
                        <span className="truncate">Scrimmage + Position + Captain Care</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Lưới 3 Card Level (Youth/Beginner · Junior · Senior) kèm Lịch thực tế & 3 gói 70k / 150k / 250k */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading font-black text-sm sm:text-base text-white">
                    {tr(
                      'Chọn Nhanh Gói Open Scrimmage Theo Trình Độ & Lịch Đội',
                      'Quick-Book Open Scrimmage By Squad Level & Schedule'
                    )}
                  </h3>
                  <Link
                    to="/services/training-scrimmage"
                    className="text-xs font-bold text-orange-300 hover:text-white inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{tr('Xem tất cả gói Scrimmage & Coaching', 'View All Scrimmage & Coaching')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {groupedSchedules.map(({ level, theme, slots }) => {
                    const lvlKey = level as 'YOUTH' | 'JUNIOR' | 'SENIOR';
                    const levelSubtitle =
                      lvlKey === 'YOUTH'
                        ? tr('Beginner / Cơ bản', 'Beginner / Fundamentals')
                        : lvlKey === 'JUNIOR'
                          ? tr('Intermediate / Trung cấp', 'Intermediate (USAV B–BB)')
                          : tr('Advanced / Nâng cao 5-1', 'Advanced 5-1 (USAV A–Open)');

                    const tiers: Array<{
                      pkgKey: DropInPackageKey;
                      priceTag: string;
                      title: string;
                      cls: string;
                    }> = [
                      {
                        pkgKey: lvlKey === 'SENIOR' ? '70K_SENIOR' : '70K_JUNIOR',
                        priceTag: tr('70k / buổi', '70k / session'),
                        title:
                          lvlKey === 'SENIOR'
                            ? 'Open Scrimmage Matchplay (Senior)'
                            : 'Open Scrimmage Matchplay (Junior)',
                        cls: 'bg-emerald-500/[0.08] hover:bg-emerald-500/[0.16] border-emerald-500/30 text-emerald-200',
                      },
                      {
                        pkgKey: '150K_POS',
                        priceTag: tr('150k / buổi', '150k / session'),
                        title: 'Scrimmage + Fixed Position',
                        cls: 'bg-amber-500/[0.08] hover:bg-amber-500/[0.16] border-amber-500/35 text-amber-200',
                      },
                      {
                        pkgKey: '250K_CARE',
                        priceTag: tr('250k / buổi', '250k / session'),
                        title: 'Scrimmage + Position + Captain Care',
                        cls: 'bg-orange-500/[0.10] hover:bg-orange-500/[0.20] border-orange-500/40 text-orange-200',
                      },
                    ];

                    return (
                      <div
                        key={`dropin-${level}`}
                        className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-black uppercase tracking-wider ${theme.badgeClass}`}>
                              {isVi ? theme.labelVi : theme.labelEn}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400">{levelSubtitle}</span>
                          </div>

                          {/* Lịch tập thực tế của đội */}
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                              {tr('Lịch sinh hoạt thực tế:', 'Live Squad Schedule:')}
                            </span>
                            {slots.length === 0 ? (
                              <div className="rounded-xl bg-black/25 border border-white/[0.06] px-3 py-2 text-[11px] text-slate-400">
                                {tr('Cập nhật hàng tuần qua Đội trưởng', 'Updated weekly by Team Captain')}
                              </div>
                            ) : (
                              slots.map((slot) => {
                                const { sessionDay } = getLocalizedClubScheduleSlot(slot, isVi);
                                const { dayLabel, timeLabel } = splitSessionDayTime(sessionDay);
                                return (
                                  <div
                                    key={`dropin-slot-${slot.id}`}
                                    className="rounded-xl bg-black/25 border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]"
                                  >
                                    <span className={`font-bold ${theme.dayTextClass}`}>{dayLabel}</span>
                                    {timeLabel && (
                                      <span className="font-mono font-semibold text-slate-200 shrink-0">{timeLabel}</span>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* 3 Nút gói: 70k / 150k / 250k (Mở ngay biểu mẫu đăng ký & VietQR tại trang How To Join) */}
                        <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                          {tiers.map((tier) => (
                            <button
                              key={tier.pkgKey}
                              type="button"
                              onClick={() => handleOpenDropInBooking(tier.pkgKey, lvlKey)}
                              className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs text-left transition-colors cursor-pointer ${tier.cls}`}
                            >
                              <div className="min-w-0">
                                <strong className="font-mono font-black text-white block leading-tight">
                                  {tier.priceTag}
                                </strong>
                                <span className="text-[11px] opacity-90 block truncate">{tier.title}</span>
                              </div>
                              <ChevronRight className="w-4 h-4 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3B. SESSION FORMAT: MAX 21 PLAYERS · 3 TEAMS x 7 · ROTATION & TACTICAL RULES */}
        <section className="rounded-3xl bg-[#0D111A] border border-orange-500/30 p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-orange-400">
                <Users className="w-3.5 h-3.5" />
                <span>{tr('Thể Thức Một Buổi Chơi Tiêu Chuẩn', 'Standard Session Format & Rotation')}</span>
              </span>
              <h2 className="text-xl sm:text-2xl font-black font-heading text-white">
                {tr('Giới Hạn Tối Đa 21 Người · Chia 3 Đội × 7 VĐV (Cầu 5-1 / 6-2)', 'Capped at 21 Players · 3 Teams × 7 Athletes (5-1 / 6-2 Systems)')}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 font-mono text-xs font-black">
              21 Max = 3 Teams × 7
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
            {/* Roster Composition + Position Tactical Requirements (7 cols) */}
            <div className="lg:col-span-7 rounded-2xl bg-[#080B12] border border-white/10 p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="font-heading font-black text-sm text-white">
                  {tr('Cơ cấu chuẩn mỗi đội (7 người) & Hệ thống chiến thuật', '7-Player Team Lineup & Tactical Systems')}
                </h3>
                <p className="text-slate-300 leading-relaxed">
                  {tr(
                    'Mỗi buổi chơi chỉ nhận tối đa 21 người đăng ký để đảm bảo thời lượng đánh dày, chia đều thành 3 đội (7 người/đội), vận hành sơ đồ 5-1 hoặc 6-2 tùy theo độ đa dạng vị trí của người chơi:',
                    'Each session caps at 21 players for maximum court time, split into 3 balanced 7-player teams running 5-1 or 6-2 rotations depending on player versatility:'
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    tr('2 Chủ công (OH)', '2 Outside Hitters (OH)'),
                    tr('2 Phụ công (MB)', '2 Middle Blockers (MB)'),
                    tr('1 Đối chuyền (OP)', '1 Opposite (OP)'),
                    tr('1 Chuyền hai (S)', '1 Setter (S)'),
                    tr('1 Libero (L)', '1 Libero (L)'),
                  ].map((pos) => (
                    <span key={pos} className="px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-orange-200 font-bold text-[11px]">
                      {pos}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-white/10">
                <div className="rounded-xl bg-[#0D111A] border border-amber-500/25 p-3 space-y-1">
                  <strong className="text-amber-300 block">{tr('Yêu cầu với Phụ công (MB):', 'Middle Blocker (MB) Requirement:')}</strong>
                  <p className="text-slate-300 text-[11.5px] leading-relaxed">
                    {tr(
                      'Cần nắm rõ luật thay người tự do với Libero khi xoay xuống cầu dưới (sau khi kết thúc lượt phát bóng).',
                      'Must clearly understand Libero substitution rules when rotating into the back row.'
                    )}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0D111A] border border-sky-500/25 p-3 space-y-1">
                  <strong className="text-sky-300 block">{tr('Yêu cầu với Chuyền hai (S):', 'Setter (S) Requirement:')}</strong>
                  <p className="text-slate-300 text-[11.5px] leading-relaxed">
                    {tr(
                      'Nắm vững luật xoay cầu 5-1 & cách chạy đổi vị trí, chủ động biết khi nào đội đang ở cầu 2 công hay cầu 3 công và phân phối bóng đều cho các mũi công.',
                      'Master 5-1 rotational positioning & transitions, actively track 2-hitter vs 3-hitter front-row rotations, and distribute sets evenly across attackers.'
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Session Warm-up & 3-Team Rotation Rules (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl bg-[#080B12] border border-emerald-500/25 p-4 sm:p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="font-heading font-black text-sm text-emerald-300">
                  {tr('Nhịp Độ Khởi Động & Luật Xoay Vòng 3 Đội', 'Warm-Up & 3-Team Court Rotation Flow')}
                </h3>
                <ol className="space-y-2.5 text-slate-200">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 font-mono text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">1</span>
                    <span className="leading-relaxed">
                      <strong className="text-white">{tr('15 phút đầu giờ:', 'First 15 minutes:')}</strong>{' '}
                      {tr('Khởi động làm nóng toàn thân (body warm-up) và khởi động đập/bắt bóng trên lưới (net warm-up).', 'Full-body dynamic warm-up followed by on-net hitting & passing warm-up.')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 font-mono text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">2</span>
                    <span className="leading-relaxed">
                      <strong className="text-white">{tr('Trận mở màn (Set 25 điểm):', 'Opening Set (to 25 pts):')}</strong>{' '}
                      {tr('Team 1 và Team 2 vào đấu trước 1 set chạm 25. Đội thua ra nghỉ 1 set, Team 3 vào đấu cùng đội thắng.', 'Team 1 and Team 2 play a 25-point set first. The losing team rests 1 set while Team 3 enters to face the winner.')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">3</span>
                    <span className="leading-relaxed">
                      <strong className="text-emerald-300">{tr('Xoay vòng 2 set chơi – 1 set nghỉ:', 'Play 2 Sets Max – Rest 1 Set:')}</strong>{' '}
                      {tr('Các đội cứ luân phiên chơi tối đa 2 set liên tiếp rồi ra nghỉ 1 set xoay vòng công bằng cho đến hết giờ.', 'Teams rotate continuously — playing at most 2 consecutive sets before resting 1 set — right until the end of the session.')}
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* 4. 6-STEP REAL-WORLD ONBOARDING TIMELINE */}
        <section className="space-y-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-orange-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tr('Quy Trình Thực Tế 6 Bước', 'Real-World 6-Step Journey')}</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-white">
              {tr('Từ Lúc Điền Đơn Đến Khi Sinh Hoạt Chính Thức Trong Đội', 'From Registration Form to Official Squad Membership')}
            </h2>
          </div>

          {/* Quick Visual Countdown Strip: -48h -> -6h -> -3h -> Play */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {[
              [tr('Trước 2 ngày', '2 Days Before'), tr('Đội trưởng mở đk & xếp đội hình', 'Captain opens sign-up & lineups'), 'text-sky-300 border-sky-500/25'],
              [tr('Trước 6 tiếng', '6 Hours Before'), tr('Hoàn tất đóng phí buổi chơi', 'Complete session fee transfer'), 'text-amber-300 border-amber-500/25'],
              [tr('Trước ≥ 3 tiếng', '≥ 3 Hours Before'), tr('Báo nghỉ được hoàn 100% phí', '100% refund if cancelling'), 'text-emerald-300 border-emerald-500/25'],
              [tr('Sát giờ (< 3 tiếng)', '< 3 Hours Before'), tr('Báo nghỉ chỉ hoàn 50% phí', '50% refund on late cancel'), 'text-orange-300 border-orange-500/25'],
            ].map(([time, note, cls]) => (
              <div key={time} className={`rounded-2xl bg-[#0D111A] border ${cls} p-3 space-y-0.5`}>
                <strong className="font-mono text-xs block">{time}</strong>
                <span className="text-[11px] text-slate-300 block leading-snug">{note}</span>
              </div>
            ))}
          </div>

          <div className="relative space-y-5 before:hidden sm:before:block before:absolute before:left-6 before:top-8 before:bottom-8 before:w-px before:bg-gradient-to-b before:from-red-600/70 before:via-orange-500/50 before:to-emerald-500/50">
            {timelineSteps.map((s) => (
              <article key={s.num} className="relative sm:pl-16">
                <div className={`hidden sm:flex absolute left-0 top-5 w-12 h-12 rounded-2xl bg-gradient-to-br font-heading font-black text-base items-center justify-center shadow-lg border ${s.nodeCls}`}>
                  {s.num}
                </div>
                <div className={`rounded-3xl bg-[#0D111A] border ${s.cardBorder || 'border-white/10'} p-5 sm:p-6 space-y-3.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${s.badgeCls}`}>{s.badge}</span>
                    <span className="text-[11px] font-mono font-semibold text-slate-400">{s.tag}</span>
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-base sm:text-lg text-white">{s.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{s.desc}</p>
                  </div>
                  {s.extra}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 5. COMMUNITY CULTURE & CODE OF CONDUCT */}
        <section className="rounded-3xl bg-[#0D111A] border border-amber-500/30 p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-black text-lg sm:text-xl text-white">
                {tr('Văn Hóa Cộng Đồng & Quy Tắc Ứng Xử Trên Sân', 'Club Culture & Courtside Code of Conduct')}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {tr('Giữ môi trường bóng chuyền văn minh, an toàn và gắn kết cho mọi thành viên:', 'Keeping DVA welcoming, respectful, and drama-free for everyone:')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
            <div className="rounded-2xl bg-[#080B12] border border-emerald-500/25 p-4 space-y-1.5">
              <strong className="text-emerald-300 font-bold flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 shrink-0" />
                <span>{tr('Vui vẻ · Hòa đồng · Không kèo cọt', 'Friendly Play · Zero Gambling')}</span>
              </strong>
              <p className="text-slate-300 leading-relaxed">
                {tr('Tuyệt đối không kèo độ tiền nong ăn thua. Mọi người ra sân rèn sức khỏe, nâng trình và kết nối bạn bè.', 'Strictly no money betting or gambling. We play for fitness, skill growth, and genuine camaraderie.')}
              </p>
            </div>

            <div className="rounded-2xl bg-[#080B12] border border-sky-500/25 p-4 space-y-1.5">
              <strong className="text-sky-300 font-bold flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>{tr('Có vấn đề → Gặp Đội trưởng đầu tiên', 'Speak to Your Team Captain First')}</span>
              </strong>
              <p className="text-slate-300 leading-relaxed">
                {tr('Trên sân nếu có bất kỳ khúc mắc hay tình huống nào phát sinh, hãy bình tĩnh trao đổi với Đội trưởng đầu tiên để có câu trả lời và hướng xử lý ngay.', 'If any issue arises on court, always approach your Team Captain first for a clear, fair, and immediate resolution.')}
              </p>
            </div>

            <div className="rounded-2xl bg-[#080B12] border border-rose-500/25 p-4 space-y-1.5">
              <strong className="text-rose-300 font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{tr('Loại khỏi đội nếu cư xử không đúng mực', 'Zero Tolerance for Toxic Behavior')}</span>
              </strong>
              <p className="text-slate-300 leading-relaxed">
                {tr('Thành viên có lời lẽ, thái độ thiếu tôn trọng đồng đội/đối thủ hoặc cư xử không đúng mực sẽ bị loại khỏi đội ngay để bảo vệ tập thể.', 'Members displaying disrespectful, aggressive, or unsportsmanlike conduct will be removed from the squad to protect the community.')}
              </p>
            </div>
          </div>
        </section>

        {/* 6. DUAL BOTTOM CTAs: /register & /services/court-booking */}
        <section className="rounded-3xl bg-gradient-to-br from-[#16121E] via-[#0F131E] to-[#1A1115] border border-orange-500/35 p-6 sm:p-10 text-center space-y-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <div className="space-y-2.5 max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tr('Sẵn Sàng Gia Nhập Cùng DVA?', 'Ready to Hit the Court?')}</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-black font-heading text-white">
              {tr('Đăng Ký Vào Đội Hoặc Đặt Sân Ngay Hôm Nay', 'Apply for a Squad or Book a Court Today')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {tr('Điền đơn gia nhập 1 trong 3 đội Youth / Junior / Senior hoặc đặt thuê riêng sân thảm Taraflex trực tuyến chỉ trong 60 giây.', 'Register to join our Youth / Junior / Senior squads or reserve an indoor Taraflex court online in under 60 seconds.')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl mx-auto">
            <Link to="/register" className="group rounded-2xl px-6 py-4 bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_28px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all flex items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center shrink-0"><UserPlus className="w-5 h-5 text-white" /></div>
                <div className="min-w-0">
                  <span className="font-heading font-black text-sm sm:text-base block leading-tight">{tr('Điền Form Gia Nhập DVA', 'Join DVA Squads (/register)')}</span>
                  <span className="text-[11px] text-orange-100/90 block mt-0.5 truncate">{tr('Phí thành viên 100k (1 lần) · Youth / Junior / Senior', '100k One-Time Membership · Youth / Junior / Senior')}</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </Link>

            <Link to="/services/court-booking" className="group rounded-2xl px-6 py-4 bg-white/[0.06] hover:bg-white/[0.11] border border-white/15 hover:border-orange-400/50 text-white active:scale-[0.98] transition-all flex items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center shrink-0"><CalendarDays className="w-5 h-5 text-orange-400" /></div>
                <div className="min-w-0">
                  <span className="font-heading font-black text-sm sm:text-base block leading-tight">{tr('Đặt Thuê Sân Riêng', 'Book Private Court')}</span>
                  <span className="text-[11px] text-slate-300 block mt-0.5 truncate">{tr('Miễn phí thuê 1 bóng Mikasa V200W khi đặt sân', 'Free rental of 1 Mikasa V200W ball per booking')}</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-orange-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </section>

        <ContactBanner />
      </div>

      {/* IN-PAGE DROP-IN SCRIMMAGE REGISTRATION & VIETQR MODAL (Giữ khách ở lại trang How To Join) */}
      {activeDropInCourse && (
        <Suspense fallback={null}>
          <TrainingRegistrationModal
            course={activeDropInCourse}
            allCourses={allModalCourses}
            isOpen={Boolean(activeDropInCourse)}
            lang={lang}
            initialLevel={initialDropInLevel}
            getPriceUnitLabel={getPriceUnitLabel}
            onClose={handleCloseDropInBooking}
          />
        </Suspense>
      )}
    </div>
  );
};

export default HowToJoinPage;
