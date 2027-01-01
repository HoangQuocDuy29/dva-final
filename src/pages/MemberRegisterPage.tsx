import React, { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  User,
  UserPlus,
  Calendar,
  Home,
  MapPin,
  Mail,
  Phone,
  Printer,
  QrCode,
  Sparkles,
  AlertCircle,
  RotateCcw,
  ChevronDown,
  Check,
} from 'lucide-react';
import { VolleyballPosition, PlayerGender, PlayerLevel, RotationKnowledge, MemberApplication } from '../types';
import { ApiError, memberService, googleScriptSyncService } from '../services/api';
import { useSystemStatus } from '../context/SystemStatusContext';
import { XmasButtonSnowRim, XmasCardSnowCap, XmasFrostCorners, XmasMerryTag, XmasSubmitAntlers } from '../components/common/SeasonalOverlay';
import { TermsConsentCheckbox } from '../components/TermsConsentCheckbox';
import { CheckoutStepper, CheckoutReconcileNote } from '../components/CheckoutStepper';
import { getInitialLang, parseSupportedLang, setAppLanguage } from '../lib/i18n';

const AuthSilkWaveBackground = lazy(() => import('../components/AuthSilkWaveBackground'));

type PageLang = 'vi' | 'en';

type NumericField = 'height' | 'weight' | 'spikeReach' | 'blockReach' | 'desiredJerseyNumber';
type FormField =
  | 'fullName'
  | 'dob'
  | 'gender'
  | 'hometownCountry'
  | 'gmail'
  | 'zalo'
  | NumericField;

type FieldErrorCode = 'required' | 'integer' | 'range' | 'format' | 'logic';
type FormAlertCode = 'validation' | 'submitFailed' | null;

const FIELD_ORDER: readonly FormField[] = [
  'fullName',
  'dob',
  'desiredJerseyNumber',
  'gender',
  'hometownCountry',
  'height',
  'weight',
  'spikeReach',
  'blockReach',
  'gmail',
  'zalo',
];

const FIELD_ELEMENT_IDS: Record<FormField, string> = {
  fullName: 'register-fullname',
  dob: 'register-dob',
  desiredJerseyNumber: 'register-jersey',
  gender: 'register-gender-label',
  hometownCountry: 'register-hometown',
  height: 'register-height',
  weight: 'register-weight',
  spikeReach: 'register-spike',
  blockReach: 'register-block',
  gmail: 'register-email',
  zalo: 'register-tel',
};

const INVISIBLE_INPUT_CHARS_RE = /[\u200B-\u200F\u202A-\u202E\uFEFF]/g;
const cleanTextInput = (value: string): string =>
  value.replace(INVISIBLE_INPUT_CHARS_RE, '').replace(/\u00A0/g, ' ').trim();

interface RotationOptionCopy {
  id: RotationKnowledge;
  label: string;
  desc: string;
}

interface LevelOptionCopy {
  title: string;
  usav: string;
  desc: string;
}

interface RegisterCopy {
  langSwitcherAria: string;
  badge: string;
  title: string;
  subtitle: string;
  usavLinkMobile: string;
  usavLinkDesktop: string;
  section1Title: string;
  section2Title: string;
  section3Title: string;
  labels: {
    fullName: string;
    dob: string;
    gender: string;
    position: string;
    level: string;
    usavInlineLink: string;
    desiredJerseyNumber: string;
    hometownCountry: string;
    height: string;
    weight: string;
    spikeReach: string;
    spikeReachHint: string;
    blockReach: string;
    blockReachHint: string;
    rotationKnowledge: string;
    gmail: string;
    gmailHint: string;
    zalo: string;
    zaloHint: string;
    instagram: string;
  };
  placeholders: {
    fullName: string;
    desiredJerseyNumber: string;
    hometownCountry: string;
    height: string;
    weight: string;
    spikeReach: string;
    blockReach: string;
    gmail: string;
    zalo: string;
    instagram: string;
  };
  genders: Record<PlayerGender, { symbol: string; label: string }>;
  positions: Record<VolleyballPosition, string>;
  levels: Record<PlayerLevel, LevelOptionCopy>;
  rotations: readonly RotationOptionCopy[];
  submitIdle: string;
  submitLoading: string;
  submitLoadingSub: string;
  inAppBrowserHintPrefix: string;
  inAppBrowserHintAction: string;
  formAlerts: Record<Exclude<FormAlertCode, null>, string>;
  errors: Record<FormField, Partial<Record<FieldErrorCode, string>>>;
  pass: {
    headerTitle: string;
    headerSubtitle: string;
    closeAria: string;
    cardEyebrow: string;
    statusPending: string;
    jerseyPrefix: string;
    jerseyTbd: string;
    positionShort: Record<VolleyballPosition, string>;
    levelName: Record<PlayerLevel, string>;
    rotationValue: Record<RotationKnowledge, string>;
    fields: {
      position: string;
      squadLevel: string;
      heightWeight: string;
      spikeBlock: string;
      tacticalSystem: string;
      applicationId: string;
    };
    qrAlt: string;
    qrFeePrefix: string;
    qrFeeUnit: string;
    btnHome: string;
    btnRegisterAnother: string;
    btnCourtMap: string;
    btnPrint: string;
  };
}

const CONTENT: Record<PageLang, RegisterCopy> = {
  vi: {
    langSwitcherAria: 'Chuyển đổi ngôn ngữ',
    badge: 'Tuyển Quân & Đăng Ký Mùa Giải 2026',
    title: 'Đăng Ký Thành Viên Chính Thức',
    subtitle:
      'Gửi hồ sơ chuyên môn và chỉ số sức bật của bạn. DVA sẽ duyệt hồ sơ trực tiếp trong vòng 24 giờ.',
    usavLinkMobile: '🇻🇳 Bảng Trình Độ USAV (C → Open)',
    usavLinkDesktop: '🇻🇳 Xem Bảng Phân Cấp Trình Độ Chuẩn USAV (C → Open)',
    section1Title: 'THÔNG TIN CÁ NHÂN & VỊ TRÍ THI ĐẤU',
    section2Title: 'CHỈ SỐ THỂ HÌNH & SỨC BẬT',
    section3Title: 'ĐỘI HÌNH CHIẾN THUẬT & THÔNG TIN LIÊN HỆ',
    labels: {
      fullName: 'Họ và tên *',
      dob: 'Ngày sinh *',
      gender: 'Giới tính *',
      position: 'Vị trí sở trường *',
      level: 'Phân hạng trình độ *',
      usavInlineLink: '🇻🇳 Bảng phân cấp USAV',
      desiredJerseyNumber: 'Số áo (#)',
      hometownCountry: 'Quê quán / Tỉnh thành *',
      height: 'Chiều cao *',
      weight: 'Cân nặng *',
      spikeReach: 'Tầm đập bóng *',
      spikeReachHint: 'Chiều cao chạm bóng tối đa khi bật đà đập bóng',
      blockReach: 'Tầm chắn bóng *',
      blockReachHint: 'Chiều cao chạm tay tối đa khi bật nhảy chắn bóng tại lưới',
      rotationKnowledge: 'Mức độ am hiểu chiến thuật xoay vòng & chạy vị trí:',
      gmail: 'Email liên hệ *',
      gmailHint: 'Hãy nhập chính xác địa chỉ Gmail của bạn để nhận phản hồi của chúng tôi',
      zalo: 'Số điện thoại / Zalo *',
      zaloHint: 'Hãy nhập chính xác SĐT Zalo để nhận thông báo từ nhóm chat',
      instagram: 'Tài khoản Instagram (Không bắt buộc)',
    },
    placeholders: {
      fullName: 'VD: Nguyễn Văn A / Trần Minh Quân',
      desiredJerseyNumber: 'VD: 15',
      hometownCountry: 'VD: Hà Nội, TP. Hồ Chí Minh, Đà Nẵng...',
      height: 'VD: 175',
      weight: 'VD: 68',
      spikeReach: 'VD: 305',
      blockReach: 'VD: 290',
      gmail: 'VD: minhquan.dva@gmail.com',
      zalo: 'VD: 0912 345 678',
      instagram: '@ten_tai_khoan hoặc bỏ trống',
    },
    genders: {
      MALE: { symbol: '♂', label: 'Nam' },
      FEMALE: { symbol: '♀', label: 'Nữ' },
    },
    positions: {
      OH: 'Chủ công',
      MB: 'Phụ công',
      OP: 'Đối chuyền',
      S: 'Chuyền hai',
      L: 'Libero',
    },
    levels: {
      SENIOR: {
        title: 'SENIOR',
        usav: 'USAV A – AA / Open',
        desc: 'Phủi cứng / Năng khiếu · Nhịp bóng nhanh & thi đấu giải',
      },
      JUNIOR: {
        title: 'JUNIOR',
        usav: 'USAV B – BB',
        desc: 'Phong trào khá / Bán chuyên · Vững bước 1 & xoay vòng',
      },
      YOUTH: {
        title: 'YOUTH',
        usav: 'USAV C – B',
        desc: 'Phong trào cơ bản / Nhập môn · Rèn kỹ thuật nền tảng',
      },
    },
    rotations: [
      {
        id: '5-1',
        label: 'Đội hình 5-1',
        desc: 'Đội hình gồm 5 người tấn công và duy nhất 1 chuyền hai',
      },
      {
        id: '6-2',
        label: 'Đội hình 6-2',
        desc: 'Đội hình linh hoạt gồm 6 người tấn công, trong đó có 2 người kiêm cả vị trí chuyền hai',
      },
      {
        id: '4-2',
        label: 'Đội hình 4-2',
        desc: 'Đội hình gồm 4 người tấn công và 2 chuyền hai đối diện nhau hàng trên và hàng dưới',
      },
      {
        id: 'BEGINNER',
        label: 'Mới tập / Cơ bản',
        desc: 'Sẽ được đội trưởng hướng dẫn chạy vị trí khi chơi',
      },
    ],
    submitIdle: 'Gửi Hồ Sơ Đăng Ký →',
    submitLoading: 'Đang gửi hồ sơ...',
    submitLoadingSub: 'Đang đồng bộ thông tin thành viên...',
    inAppBrowserHintPrefix: 'Nếu gặp lỗi trên Messenger/Zalo, hãy bấm dấu ••• góc trên và chọn ',
    inAppBrowserHintAction: 'Mở bằng trình duyệt (Safari/Chrome)',
    formAlerts: {
      validation: 'Vui lòng kiểm tra lại các trường bắt buộc (*) và điền đúng định dạng trước khi gửi.',
      submitFailed: 'Không thể gửi hồ sơ đăng ký lúc này. Vui lòng thử lại sau.',
    },
    errors: {
      fullName: {
        required: 'Vui lòng nhập họ và tên của bạn',
        range: 'Họ và tên cần từ 2 đến 100 ký tự',
      },
      dob: {
        required: 'Vui lòng chọn ngày sinh',
        format: 'Ngày sinh chưa đúng định dạng (YYYY-MM-DD)',
      },
      gender: {
        required: 'Vui lòng chọn giới tính của bạn',
      },
      hometownCountry: {
        required: 'Vui lòng nhập quê quán hoặc tỉnh/thành phố đang sinh sống',
      },
      gmail: {
        required: 'Vui lòng nhập địa chỉ email liên hệ',
        format: 'Email chưa đúng định dạng (VD: tenban@gmail.com)',
      },
      zalo: {
        required: 'Vui lòng nhập số điện thoại hoặc số Zalo',
        format: 'Số điện thoại / Zalo chưa hợp lệ (cần 8–15 chữ số)',
      },
      height: {
        required: 'Vui lòng nhập chiều cao (cm)',
        integer: 'Chỉ nhập số nguyên theo cm (VD: 175 thay vì 1.75m)',
        range: 'Chiều cao cần nằm trong khoảng 100 – 250 cm',
      },
      weight: {
        required: 'Vui lòng nhập cân nặng (kg)',
        integer: 'Chỉ nhập số nguyên theo kg (VD: 68 thay vì 68kg)',
        range: 'Cân nặng cần nằm trong khoảng 25 – 180 kg',
      },
      spikeReach: {
        required: 'Vui lòng nhập tầm đập bóng (cm)',
        integer: 'Chỉ nhập số nguyên theo cm (VD: 305 thay vì 3.05m)',
        range: 'Tầm đập bóng cần nằm trong khoảng 140 – 420 cm',
        logic: 'Tầm đập bóng (sức bật) phải luôn lớn hơn tầm chắn bóng',
      },
      blockReach: {
        required: 'Vui lòng nhập tầm chắn bóng (cm)',
        integer: 'Chỉ nhập số nguyên theo cm (VD: 290 thay vì 2.90m)',
        range: 'Tầm chắn bóng cần nằm trong khoảng 130 – 400 cm',
        logic: 'Tầm chắn bóng phải nhỏ hơn tầm đập bóng (sức bật)',
      },
      desiredJerseyNumber: {
        integer: 'Số áo chỉ gồm chữ số nguyên (VD: 15)',
        range: 'Số áo cần nằm trong khoảng 0 – 99',
      },
    },
    pass: {
      headerTitle: 'ĐĂNG KÝ THÀNH CÔNG!',
      headerSubtitle: 'Thẻ Thành Viên / Dự Tuyển Chính Thức DVA',
      closeAria: 'Đóng thẻ thành viên',
      cardEyebrow: 'CLB BÓNG CHUYỀN DVA · THẺ THÀNH VIÊN CHÍNH THỨC',
      statusPending: 'CHỜ DUYỆT HỒ SƠ',
      jerseyPrefix: 'Số áo',
      jerseyTbd: 'Chưa chọn',
      positionShort: {
        OH: 'Chủ công (OH)',
        MB: 'Phụ công (MB)',
        OP: 'Đối chuyền (OP)',
        S: 'Chuyền hai (S)',
        L: 'Libero (L)',
      },
      levelName: {
        SENIOR: 'SENIOR · Phủi cứng / Nâng cao',
        JUNIOR: 'JUNIOR · Phong trào khá',
        YOUTH: 'YOUTH · Phong trào cơ bản',
      },
      rotationValue: {
        '5-1': 'Đội hình 5-1',
        '6-2': 'Đội hình 6-2',
        '4-2': 'Đội hình 4-2',
        BEGINNER: 'Cơ bản',
      },
      fields: {
        position: 'Vị trí',
        squadLevel: 'Phân hạng',
        heightWeight: 'Chiều cao / Cân nặng',
        spikeBlock: 'Tầm đập / Tầm chắn',
        tacticalSystem: 'Chiến thuật xoay vòng',
        applicationId: 'Mã hồ sơ',
      },
      qrAlt: 'VietQR Club Entry (Phí gia nhập CLB) DVA',
      qrFeePrefix: 'Club Entry (Phí gia nhập CLB):',
      qrFeeUnit: 'đ (VietQR)',
      btnHome: 'Về Trang Chủ',
      btnRegisterAnother: 'Đăng Ký Hồ Sơ Khác',
      btnCourtMap: 'Xem Bản Đồ Sân',
      btnPrint: 'In thẻ',
    },
  },
  en: {
    langSwitcherAria: 'Language switcher',
    badge: 'Season 2026 Tryouts & Registration',
    title: 'Official Member Registration',
    subtitle:
      'Submit your playing profile and jump reach metrics. DVA will review your application directly within 24 hours.',
    usavLinkMobile: '🇺🇸 USAV Skill Levels (C → Open)',
    usavLinkDesktop: '🇺🇸 View Official USAV Skill Levels Guide (C → Open)',
    section1Title: 'PERSONAL INFORMATION & PREFERRED PLAYING POSITION',
    section2Title: 'PHYSICAL MEASUREMENTS & JUMP REACH',
    section3Title: 'TACTICAL ROTATION SYSTEMS & CONTACT',
    labels: {
      fullName: 'Full Name *',
      dob: 'Date of Birth *',
      gender: 'Gender *',
      position: 'Primary Playing Position *',
      level: 'Competitive Squad Level *',
      usavInlineLink: '🇺🇸 USAV Skill Guide',
      desiredJerseyNumber: 'Jersey (#)',
      hometownCountry: 'Hometown / City *',
      height: 'Height *',
      weight: 'Weight *',
      spikeReach: 'Spike Reach *',
      spikeReachHint: 'Max ball touch height on a full spike approach',
      blockReach: 'Block Reach *',
      blockReachHint: 'Max hand touch height on a vertical block jump at the net',
      rotationKnowledge: 'Familiarity with Volleyball Rotational Systems:',
      gmail: 'Contact Email *',
      gmailHint: 'Please enter your exact Gmail address to receive our response',
      zalo: 'Phone Number (WhatsApp / Zalo) *',
      zaloHint: 'Please enter your exact Zalo phone number to receive group chat updates',
      instagram: 'Instagram Handle (Optional)',
    },
    placeholders: {
      fullName: 'e.g., Marcus Tran / Alex Nguyen',
      desiredJerseyNumber: 'e.g., 15',
      hometownCountry: 'e.g., Hanoi, Ho Chi Minh City, Da Nang...',
      height: 'e.g., 178',
      weight: 'e.g., 70',
      spikeReach: 'e.g., 305',
      blockReach: 'e.g., 290',
      gmail: 'marcus.tran@gmail.com',
      zalo: 'e.g., 0912 345 678',
      instagram: '@your_handle or None',
    },
    genders: {
      MALE: { symbol: '♂', label: 'Male' },
      FEMALE: { symbol: '♀', label: 'Female' },
    },
    positions: {
      OH: 'Outside Hitter',
      MB: 'Middle Blocker',
      OP: 'Opposite',
      S: 'Setter',
      L: 'Libero',
    },
    levels: {
      SENIOR: {
        title: 'SENIOR',
        usav: 'USAV A – AA / Open',
        desc: 'Advanced & Competitive · Fast-tempo tournament volleyball',
      },
      JUNIOR: {
        title: 'JUNIOR',
        usav: 'USAV B – BB',
        desc: 'Intermediate Development · Solid passing & structured rotations',
      },
      YOUTH: {
        title: 'YOUTH',
        usav: 'USAV C – B',
        desc: 'Beginner / Fundamentals · Building core volleyball mechanics',
      },
    },
    rotations: [
      {
        id: '5-1',
        label: '5-1 System',
        desc: '5 attackers with 1 dedicated setter',
      },
      {
        id: '6-2',
        label: '6-2 System',
        desc: 'Flexible 6-attacker system where 2 players also serve as setters',
      },
      {
        id: '4-2',
        label: '4-2 System',
        desc: '4 attackers with 2 setters positioned opposite each other in the front and back rows',
      },
      {
        id: 'BEGINNER',
        label: 'Beginner / Fundamentals',
        desc: 'The team captain will guide you on court rotations while playing',
      },
    ],
    submitIdle: 'Submit Registration →',
    submitLoading: 'Submitting Application...',
    submitLoadingSub: 'Syncing your member profile...',
    inAppBrowserHintPrefix: 'If you encounter issues on Messenger/Zalo, tap ••• at the top right and select ',
    inAppBrowserHintAction: 'Open in Browser (Safari/Chrome)',
    formAlerts: {
      validation: 'Please fill in all required fields (*) with valid values before submitting.',
      submitFailed: 'Failed to submit application. Please try again.',
    },
    errors: {
      fullName: {
        required: 'Please enter your Full Name',
        range: 'Full Name must be between 2 and 100 characters',
      },
      dob: {
        required: 'Please select your Date of Birth',
        format: 'Please enter a valid Date of Birth (YYYY-MM-DD)',
      },
      gender: {
        required: 'Please select your Gender',
      },
      hometownCountry: {
        required: 'Please enter your Hometown / City',
      },
      gmail: {
        required: 'Please enter your Contact Email',
        format: 'Please enter a valid email address (e.g., name@gmail.com)',
      },
      zalo: {
        required: 'Please enter your Phone / Zalo Number',
        format: 'Please enter a valid phone number (8–15 digits)',
      },
      height: {
        required: 'Please enter your Height (cm)',
        integer: 'Please enter a whole number only (e.g., 178 instead of 1.78m)',
        range: 'Height must be between 100 and 250 cm',
      },
      weight: {
        required: 'Please enter your Weight (kg)',
        integer: 'Please enter a whole number only (e.g., 70 instead of 70kg)',
        range: 'Weight must be between 25 and 180 kg',
      },
      spikeReach: {
        required: 'Please enter your Spike Reach (cm)',
        integer: 'Please enter a whole number only (e.g., 305 instead of 3.05m)',
        range: 'Spike Reach must be between 140 and 420 cm',
        logic: 'Spike Reach must always be strictly greater than Block Reach',
      },
      blockReach: {
        required: 'Please enter your Block Reach (cm)',
        integer: 'Please enter a whole number only (e.g., 290 instead of 2.90m)',
        range: 'Block Reach must be between 130 and 400 cm',
        logic: 'Block Reach must be lower than Spike Reach',
      },
      desiredJerseyNumber: {
        integer: 'Please enter a whole number only (e.g., 15)',
        range: 'Jersey number must be between 0 and 99',
      },
    },
    pass: {
      headerTitle: 'REGISTRATION SUCCESSFUL!',
      headerSubtitle: 'DVA Official Tryout / Member Pass',
      closeAria: 'Close member pass',
      cardEyebrow: 'DVA VOLLEYBALL CLUB · OFFICIAL MEMBER PASS',
      statusPending: 'PENDING REVIEW',
      jerseyPrefix: 'Jersey',
      jerseyTbd: 'TBD',
      positionShort: {
        OH: 'Outside Hitter (OH)',
        MB: 'Middle Blocker (MB)',
        OP: 'Opposite (OP)',
        S: 'Setter (S)',
        L: 'Libero (L)',
      },
      levelName: {
        SENIOR: 'SENIOR · Advanced Squad',
        JUNIOR: 'JUNIOR · Development Squad',
        YOUTH: 'YOUTH · Fundamentals',
      },
      rotationValue: {
        '5-1': '5-1 System',
        '6-2': '6-2 System',
        '4-2': '4-2 System',
        BEGINNER: 'Beginner',
      },
      fields: {
        position: 'Position',
        squadLevel: 'Squad Level',
        heightWeight: 'Height / Weight',
        spikeBlock: 'Spike / Block Reach',
        tacticalSystem: 'Tactical System',
        applicationId: 'Application ID',
      },
      qrAlt: 'DVA Club Entry Fee VietQR',
      qrFeePrefix: 'Club Entry Fee:',
      qrFeeUnit: 'VND (VietQR)',
      btnHome: 'Back to Home',
      btnRegisterAnother: 'Register Another Player',
      btnCourtMap: 'View Court Map',
      btnPrint: 'Print Pass',
    },
  },
};

const GENDER_ORDER: readonly PlayerGender[] = ['MALE', 'FEMALE'];
const POSITION_ORDER: readonly VolleyballPosition[] = ['OH', 'MB', 'OP', 'S', 'L'];
const LEVEL_ORDER: readonly PlayerLevel[] = ['SENIOR', 'JUNIOR', 'YOUTH'];

const createInitialFormData = (level: PlayerLevel) => ({
  fullName: '',
  dob: '2005-01-01',
  gender: '' as '' | PlayerGender,
  position: 'OH' as VolleyballPosition,
  hometownCountry: '',
  desiredJerseyNumber: '' as string | number,
  level,
  height: '',
  weight: '',
  spikeReach: '',
  blockReach: '',
  gmail: '',
  instagram: '',
  zalo: '',
  rotationKnowledge: '5-1' as RotationKnowledge,
});

export const MemberRegisterPage: React.FC = () => {
  const { seasonalTheme } = useSystemStatus();
  const isXmas = seasonalTheme === 'WINTER_XMAS';
  const [searchParams] = useSearchParams();

  const initialLevel = (() => {
    const raw = (searchParams.get('level') || '').trim().toUpperCase();
    return raw === 'SENIOR' || raw === 'JUNIOR' || raw === 'YOUTH' ? (raw as PlayerLevel) : 'JUNIOR';
  })();

  const [lang, setLang] = useState<PageLang>(() => getInitialLang('en'));

  useEffect(() => {
    const urlLang = parseSupportedLang(searchParams.get('lang'));
    if (urlLang && urlLang !== lang) setLang(urlLang);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectLang = (next: PageLang) => { setLang(next); setAppLanguage(next); };

  const copy = CONTENT[lang];

  const [formData, setFormData] = useState(() => createInitialFormData(initialLevel));
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FormField, FieldErrorCode>>>({});
  const [formAlert, setFormAlert] = useState<FormAlertCode>(null);
  const [submitErrorDetail, setSubmitErrorDetail] = useState<string | null>(null);
  const [validationToast, setValidationToast] = useState<{ title: string; items: string[] } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);
  const [levelMenuOpen, setLevelMenuOpen] = useState(false);
  const levelDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!levelMenuOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (levelDropdownRef.current && !levelDropdownRef.current.contains(event.target as Node)) {
        setLevelMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLevelMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [levelMenuOpen]);
  const [submittedApp, setSubmittedApp] = useState<MemberApplication | null>(() => {
    try {
      const saved = sessionStorage.getItem('dva_submitted_app');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);

  const getFieldLabel = (field: FormField): string =>
    copy.labels[field].replace(/\s*\*$/, '').trim();

  const scrollToField = (field: FormField) => {
    const id = FIELD_ELEMENT_IDS[field];
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el instanceof HTMLInputElement || el instanceof HTMLButtonElement) {
      window.setTimeout(() => {
        try {
          el.focus({ preventScroll: true });
        } catch {
          // ignore
        }
      }, 250);
    }
  };

  const getFieldError = (field: FormField): string | undefined => {
    const code = fieldErrors[field];
    return code ? copy.errors[field][code] : undefined;
  };

  const clearFieldError = (field: FormField) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formAlert) {
      setFormAlert(null);
      setSubmitErrorDetail(null);
    }
  };

  const formatSubmitError = (err: unknown): string => {
    if (err instanceof ApiError) {
      const serverMsg = (err.message || '').trim();
      if (err.status === 408) {
        return lang === 'vi'
          ? 'Kết nối tới máy chủ mất quá nhiều thời gian (máy chủ đang khởi động). Vui lòng bấm gửi lại sau vài giây.'
          : 'The request timed out while waking up the server. Please tap Submit again in a few seconds.';
      }
      if (err.status === 0) {
        return lang === 'vi'
          ? 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng hoặc mở trang bằng Safari/Chrome.'
          : 'Cannot reach the server. Please check your internet connection or open this page in Safari/Chrome.';
      }
      if (err.status === 429) {
        return lang === 'vi'
          ? 'Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng đợi ít phút rồi thử lại.'
          : 'Too many submissions in a short time. Please wait a few minutes and try again.';
      }
      if (err.status === 409) {
        return serverMsg || (lang === 'vi'
          ? 'Email hoặc SĐT này đã đăng ký trước đó. Vui lòng kiểm tra lại.'
          : 'This email or phone number has already been registered.');
      }
      if (err.status === 400 && serverMsg) {
        const lower = serverMsg.toLowerCase();
        if (lang === 'vi') {
          if (lower.includes('fullname')) return 'Họ và tên chưa hợp lệ (cần từ 2 đến 100 ký tự).';
          if (lower.includes('dob')) return 'Ngày sinh chưa đúng định dạng (YYYY-MM-DD). Vui lòng chọn lại ngày sinh.';
          if (lower.includes('gender')) return 'Vui lòng chọn giới tính (Nam / Nữ).';
          if (lower.includes('desiredjerseynumber')) return 'Số áo mong muốn phải là số nguyên từ 0 đến 99.';
          if (lower.includes('spikereach') && lower.includes('blockreach')) {
            return 'Tầm đập bóng (sức bật) phải luôn lớn hơn tầm chắn bóng.';
          }
          if (lower.includes('spikereach')) return 'Tầm đập bóng cần nằm trong khoảng 140 – 420 cm.';
          if (lower.includes('blockreach')) return 'Tầm chắn bóng cần nằm trong khoảng 130 – 400 cm.';
          if (lower.includes('height')) return 'Chiều cao cần nằm trong khoảng 100 – 250 cm.';
          if (lower.includes('weight')) return 'Cân nặng cần nằm trong khoảng 25 – 180 kg.';
          if (lower.includes('gmail')) return 'Địa chỉ email chưa đúng định dạng. Vui lòng kiểm tra lại.';
          if (lower.includes('zalo')) return 'Số điện thoại / Zalo chưa hợp lệ (cần 8 – 15 chữ số).';
          if (lower.includes('hometowncountry')) return 'Vui lòng nhập quê quán / tỉnh thành hợp lệ.';
          if (lower.includes('rotationknowledge')) return 'Vui lòng chọn lại mục am hiểu chiến thuật xoay vòng.';
        }
        return serverMsg;
      }
      if (err.status >= 500) {
        return lang === 'vi'
          ? 'Hệ thống đang bận tạm thời. Vui lòng thử lại sau ít phút.'
          : 'The server is temporarily busy. Please try again in a moment.';
      }
      if (serverMsg) return serverMsg;
    }
    return copy.formAlerts.submitFailed;
  };

  const handleClosePass = () => {
    setSubmittedApp(null);
    try {
      sessionStorage.removeItem('dva_submitted_app');
    } catch {
      // ignore
    }
  };

  const handleRegisterAnother = () => {
    handleClosePass();
    setFormData(createInitialFormData(initialLevel));
    setFieldErrors({});
    setFormAlert(null);
    setSubmitErrorDetail(null);
    setValidationToast(null);
  };

  const handleNumericInput = (field: NumericField, val: string) => {
    const nextForm = { ...formData, [field]: val };
    setFormData(nextForm);

    if (val === '') {
      clearFieldError(field);
      if (field === 'spikeReach' || field === 'blockReach') {
        const paired: NumericField = field === 'spikeReach' ? 'blockReach' : 'spikeReach';
        setFieldErrors((prev) => {
          if (prev[paired] !== 'logic') return prev;
          const next = { ...prev };
          delete next[paired];
          return next;
        });
      }
      return;
    }

    if (!/^\d+$/.test(val)) {
      setFieldErrors((prev) => ({ ...prev, [field]: 'integer' }));
      return;
    }

    if (field === 'spikeReach' || field === 'blockReach') {
      const spikeVal = cleanTextInput(String(nextForm.spikeReach));
      const blockVal = cleanTextInput(String(nextForm.blockReach));
      const spikeOk = /^\d+$/.test(spikeVal);
      const blockOk = /^\d+$/.test(blockVal);
      if (spikeOk && blockOk) {
        const s = parseInt(spikeVal, 10);
        const b = parseInt(blockVal, 10);
        if (s >= 140 && s <= 420 && b >= 130 && b <= 400 && s <= b) {
          setFieldErrors((prev) => ({ ...prev, spikeReach: 'logic', blockReach: 'logic' }));
          return;
        }
      }
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        const paired: NumericField = field === 'spikeReach' ? 'blockReach' : 'spikeReach';
        if (next[paired] === 'logic') delete next[paired];
        return next;
      });
      if (formAlert) {
        setFormAlert(null);
        setSubmitErrorDetail(null);
      }
      return;
    }

    clearFieldError(field);
  };

  const handleNumericKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    field: NumericField
  ) => {
    if (
      e.key === 'Backspace' ||
      e.key === 'Delete' ||
      e.key === 'Tab' ||
      e.key === 'Escape' ||
      e.key === 'Enter' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'Home' ||
      e.key === 'End' ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }

    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      setFieldErrors((prev) => ({ ...prev, [field]: 'integer' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Partial<Record<FormField, FieldErrorCode>> = {};

    const fullNameStr = cleanTextInput(formData.fullName);
    if (!fullNameStr) {
      errors.fullName = 'required';
    } else if (fullNameStr.length < 2 || fullNameStr.length > 100) {
      errors.fullName = 'range';
    }

    const dobRaw = cleanTextInput(formData.dob);
    const dobStr = dobRaw.length > 10 && /^\d{4}-\d{2}-\d{2}[T\s]/.test(dobRaw) ? dobRaw.slice(0, 10) : dobRaw;
    if (!dobStr) {
      errors.dob = 'required';
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) {
      errors.dob = 'format';
    }

    if (!formData.gender) {
      errors.gender = 'required';
    }

    const hometownStr = cleanTextInput(formData.hometownCountry);
    if (!hometownStr) {
      errors.hometownCountry = 'required';
    }

    const emailStr = cleanTextInput(formData.gmail).toLowerCase();
    if (!emailStr) {
      errors.gmail = 'required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr)) {
      errors.gmail = 'format';
    }

    const phoneRaw = cleanTextInput(formData.zalo);
    const phoneNormalized = phoneRaw.replace(/[\s.\-()]/g, '');
    if (!phoneRaw) {
      errors.zalo = 'required';
    } else if (!/^\+?\d{8,15}$/.test(phoneNormalized)) {
      errors.zalo = 'format';
    }

    const heightStr = cleanTextInput(String(formData.height));
    if (!heightStr) {
      errors.height = 'required';
    } else if (!/^\d+$/.test(heightStr)) {
      errors.height = 'integer';
    } else {
      const h = parseInt(heightStr, 10);
      if (h < 100 || h > 250) errors.height = 'range';
    }

    const weightStr = cleanTextInput(String(formData.weight));
    if (!weightStr) {
      errors.weight = 'required';
    } else if (!/^\d+$/.test(weightStr)) {
      errors.weight = 'integer';
    } else {
      const w = parseInt(weightStr, 10);
      if (w < 25 || w > 180) errors.weight = 'range';
    }

    const spikeStr = cleanTextInput(String(formData.spikeReach));
    let validSpike: number | null = null;
    if (!spikeStr) {
      errors.spikeReach = 'required';
    } else if (!/^\d+$/.test(spikeStr)) {
      errors.spikeReach = 'integer';
    } else {
      const s = parseInt(spikeStr, 10);
      if (s < 140 || s > 420) errors.spikeReach = 'range';
      else validSpike = s;
    }

    const blockStr = cleanTextInput(String(formData.blockReach));
    let validBlock: number | null = null;
    if (!blockStr) {
      errors.blockReach = 'required';
    } else if (!/^\d+$/.test(blockStr)) {
      errors.blockReach = 'integer';
    } else {
      const b = parseInt(blockStr, 10);
      if (b < 130 || b > 400) errors.blockReach = 'range';
      else validBlock = b;
    }

    if (validSpike !== null && validBlock !== null && validSpike <= validBlock) {
      errors.spikeReach = 'logic';
      errors.blockReach = 'logic';
    }

    const jerseyStr = cleanTextInput(String(formData.desiredJerseyNumber));
    if (jerseyStr) {
      if (!/^\d+$/.test(jerseyStr)) {
        errors.desiredJerseyNumber = 'integer';
      } else {
        const j = parseInt(jerseyStr, 10);
        if (j < 0 || j > 99) errors.desiredJerseyNumber = 'range';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormAlert('validation');
      setSubmitErrorDetail(null);

      const orderedInvalid = FIELD_ORDER.filter((f) => Boolean(errors[f]));
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setValidationToast({
        title:
          lang === 'vi'
            ? `Vui lòng kiểm tra lại ${orderedInvalid.length} mục chưa hợp lệ:`
            : `Please check ${orderedInvalid.length} missing or invalid field${orderedInvalid.length > 1 ? 's' : ''}:`,
        items: orderedInvalid.map((f) => {
          const code = errors[f]!;
          return `${getFieldLabel(f)} — ${copy.errors[f][code] || ''}`;
        }),
      });
      toastTimerRef.current = window.setTimeout(() => {
        setValidationToast(null);
        toastTimerRef.current = null;
      }, 7000);

      if (orderedInvalid.length > 0) {
        scrollToField(orderedInvalid[0]);
      }
      return;
    }

    if (!termsAgreed) {
      setTermsError(true);
      return;
    }

    setFieldErrors({});
    setFormAlert(null);
    setSubmitErrorDetail(null);
    setValidationToast(null);
    setIsSubmitting(true);
    try {
      const parsedJersey = jerseyStr ? parseInt(jerseyStr, 10) : 0;
      const parsedHeight = parseInt(heightStr, 10);
      const parsedWeight = parseInt(weightStr, 10);
      const parsedSpike = parseInt(spikeStr, 10);
      const parsedBlock = parseInt(blockStr, 10);
      const cleanInstagram = cleanTextInput(formData.instagram);

      const created = await memberService.register({
        ...formData,
        fullName: fullNameStr,
        dob: dobStr,
        hometownCountry: hometownStr,
        gmail: emailStr,
        zalo: phoneNormalized,
        gender: formData.gender || null,
        desiredJerseyNumber: parsedJersey,
        height: parsedHeight,
        weight: parsedWeight,
        spikeReach: parsedSpike,
        blockReach: parsedBlock,
        instagram: cleanInstagram ? cleanInstagram : 'None',
      });
      setSubmittedApp(created);
      setTermsAgreed(false);
      setTermsError(false);
      try {
        sessionStorage.setItem('dva_submitted_app', JSON.stringify(created));
      } catch {
        // ignore
      }

      // Realtime Google Sheets Sync (Tab: TuyenThanhVien)
      googleScriptSyncService.syncToGoogleSheet('TuyenThanhVien', {
        'Họ và tên': fullNameStr,
        'Ngày sinh': dobStr,
        'Vị trí': formData.position,
        'Cấp độ': formData.level === 'SENIOR' ? 'Senior (Advanced, 3+ yrs)' : formData.level === 'JUNIOR' ? 'Junior (Intermediate)' : 'Youth',
        'Số áo mong muốn': parsedJersey,
        'Chiều cao (cm)': parsedHeight,
        'Cân nặng (kg)': parsedWeight,
        'Bật đập (cm)': parsedSpike,
        'Bật chắn (cm)': parsedBlock,
        'Số Zalo': phoneNormalized,
        'Email': emailStr,
        'Instagram': cleanInstagram || 'None',
        'Chiến thuật 5-1': formData.rotationKnowledge,
        'Quê quán': hometownStr,
        'Thời gian gửi': new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }),
        'Giới tính': formData.gender === 'MALE' ? 'Nam' : formData.gender === 'FEMALE' ? 'Nữ' : '',
      });
    } catch (err) {
      console.error('[MemberRegister Submit Error]', err);
      setFormAlert('submitFailed');
      setSubmitErrorDetail(formatSubmitError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const glassInput = (hasError?: boolean, paddingClass = 'px-3.5') =>
    `dva-glass-input bg-[#14171f]/90 border-white/12 hover:bg-[#191d28]/95 focus:bg-[#191d28] w-full min-w-0 py-2.5 sm:py-3 ${paddingClass} text-base sm:text-sm placeholder:text-sm ${
      isXmas && !hasError
        ? '!border-amber-200/[0.15] shadow-[inset_0_1px_0_rgba(254,243,199,0.12),inset_0_2px_4px_rgba(0,0,0,0.35)] hover:!border-amber-300/30 hover:!bg-[#191d28] focus:!border-amber-400/70 focus:!bg-[#191d28] focus:!ring-amber-400/15'
        : ''
    } ${
      hasError ? '!border-red-500/80 focus:!border-red-500 focus:!ring-red-500/15' : ''
    }`;

  const sectionHeaderClass = isXmas
    ? 'text-xs sm:text-sm font-extrabold text-white uppercase tracking-wider border-b border-amber-200/15 pb-2.5 sm:pb-3 flex items-start sm:items-center gap-3'
    : 'text-xs sm:text-sm font-extrabold text-white uppercase tracking-wider border-b border-white/10 pb-2.5 sm:pb-3 flex items-start sm:items-center gap-3';

  const sectionBadgeClass = isXmas
    ? 'w-5 h-5 mt-0.5 sm:mt-0 rounded-full bg-gradient-to-br from-rose-700 via-red-600 to-amber-500 text-amber-50 ring-1 ring-amber-200/35 shadow-[0_0_12px_rgba(245,158,11,0.32)] text-[10px] flex items-center justify-center font-bold shrink-0'
    : 'w-5 h-5 mt-0.5 sm:mt-0 rounded-full bg-gradient-to-br from-red-600 to-orange-500 text-white text-[10px] flex items-center justify-center font-bold shrink-0';

  const selectedLevelOption = copy.levels[formData.level];

  const clubEntryFee = submittedApp?.entryFee ?? 100000;
  const clubEntryQrUrl = (() => {
    if (!submittedApp) return '';
    if (submittedApp.vietqrUrl) return submittedApp.vietqrUrl;
    const cleanPhone = (submittedApp.zalo || '').replace(/\D/g, '').slice(-12);
    const prefix = 'register_';
    const infix = '_clubentry_';
    const maxNameLen = Math.max(6, 50 - prefix.length - infix.length - cleanPhone.length);
    const rawSlug = (submittedApp.fullName || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const trimmedName = rawSlug.slice(0, maxNameLen).replace(/_+$/g, '') || 'member';
    const fallbackTransfer = cleanPhone
      ? `${prefix}${trimmedName}${infix}${cleanPhone}`
      : `${prefix}${trimmedName}_clubentry`;
    const addInfo = submittedApp.transferContent || fallbackTransfer;
    return `https://img.vietqr.io/image/MB-0002090671521-compact2.png?amount=${clubEntryFee}&addInfo=${encodeURIComponent(addInfo)}&accountName=HOANG%20QUOC%20DUY`;
  })();

  return (
    <div className="min-h-screen text-white py-8 sm:py-12">
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="fixed inset-0 -z-10 h-full w-full pointer-events-none bg-[#050507]"
          />
        }
      >
        <AuthSilkWaveBackground />
      </Suspense>
      {/* Floating Validation Alert Toast (always visible on mobile after auto-scroll) */}
      {validationToast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-lg rounded-2xl bg-[#1A0D10]/95 backdrop-blur-2xl border border-red-500/60 shadow-[0_16px_48px_rgba(220,38,38,0.35)] px-4 py-3.5 text-xs sm:text-sm text-red-100 animate-in fade-in"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="font-bold text-red-200 leading-snug">{validationToast.title}</p>
              <ul className="space-y-0.5 text-[11px] sm:text-xs text-red-200/90 list-disc pl-4 max-h-32 overflow-y-auto">
                {validationToast.items.slice(0, 5).map((item, idx) => (
                  <li key={idx} className="leading-snug">{item}</li>
                ))}
                {validationToast.items.length > 5 && (
                  <li className="leading-snug opacity-80">
                    {lang === 'vi'
                      ? `và ${validationToast.items.length - 5} mục khác...`
                      : `and ${validationToast.items.length - 5} more...`}
                  </li>
                )}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setValidationToast(null)}
              aria-label={lang === 'vi' ? 'Đóng thông báo' : 'Dismiss alert'}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-red-200 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Top Bar: Spatial Glassmorphism Language Switcher (synced with /information/skill-levels) */}
        <div className="flex items-center justify-center sm:justify-end">
          <div
            role="group"
            aria-label={copy.langSwitcherAria}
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

        {/* Header */}
        <div className="text-center space-y-2.5 sm:space-y-3">
          <span className="dva-glass-pill inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-orange-300 uppercase tracking-wider sm:tracking-widest rounded-full max-w-full">
            <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span>{copy.badge}</span>
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-white font-heading">
            {copy.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
            {copy.subtitle}
          </p>
          <div className="pt-1 flex justify-center">
            <Link
              to="/information/skill-levels"
              className="inline-flex items-center justify-center gap-2 max-w-full rounded-full bg-orange-500/10 border border-orange-500/30 hover:bg-orange-500/20 px-4 py-2 text-xs sm:text-sm font-medium text-orange-200 hover:text-white leading-snug shadow-[0_0_20px_rgba(249,115,22,0.12)] transition-all duration-200"
            >
              <span className="sm:hidden whitespace-nowrap">{copy.usavLinkMobile}</span>
              <span className="hidden sm:inline">{copy.usavLinkDesktop}</span>
            </Link>
          </div>
        </div>

        {/* Official DVA Athlete Membership Card Notification Modal */}
        {submittedApp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-in fade-in">
            <div className="max-w-xl w-full rounded-3xl bg-[#0B0D12]/90 backdrop-blur-2xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden text-white relative max-h-[90dvh] flex flex-col">
              {/* Header */}
              <div className="bg-white/[0.03] px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center font-black text-white text-base shadow-lg shadow-orange-950/50 shrink-0">
                    DVA
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-black text-sm sm:text-base text-white tracking-wide truncate">
                      {copy.pass.headerTitle}
                    </h3>
                    <p className="text-[11px] text-orange-300 font-semibold truncate">
                      {copy.pass.headerSubtitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClosePass}
                  aria-label={copy.pass.closeAria}
                  className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0 transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Pass Body */}
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain no-scrollbar">
                {/* Spatial Glass DVA Member Pass Card (single-layer GPU: no nested blur inside modal) */}
                <div className="rounded-3xl bg-gradient-to-br from-orange-500/20 via-rose-600/15 to-white/[0.04] border border-white/20 p-4 sm:p-6 shadow-2xl relative overflow-hidden">
                  <div className="absolute right-4 -bottom-6 font-black text-8xl text-white/[0.04] select-none pointer-events-none font-heading">
                    DVA
                  </div>

                  <div className="flex flex-col sm:flex-row sm:justify-between items-start gap-2.5">
                    <div className="min-w-0 w-full sm:w-auto">
                      <span className="text-[10px] font-black uppercase tracking-widest text-orange-300 block">
                        {copy.pass.cardEyebrow}
                      </span>
                      <h2 className="font-heading font-black text-xl sm:text-2xl text-white tracking-tight mt-1 truncate">
                        {submittedApp.fullName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-red-600 to-orange-500 text-white shadow">
                          {copy.pass.positionShort[submittedApp.position]} · {submittedApp.level}
                        </span>
                        <span className="dva-glass-pill px-2.5 py-0.5 text-[11px] font-mono text-white">
                          {copy.pass.jerseyPrefix} #{submittedApp.desiredJerseyNumber || copy.pass.jerseyTbd}
                        </span>
                        {submittedApp.gender && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              submittedApp.gender === 'MALE'
                                ? 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                                : 'bg-pink-500/15 text-pink-200 border-pink-400/40'
                            }`}
                          >
                            {copy.genders[submittedApp.gender].symbol} {copy.genders[submittedApp.gender].label}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-200 border border-amber-400/40 shrink-0">
                      {copy.pass.statusPending}
                    </span>
                  </div>

                  {/* Metrics Grid (1-col mobile -> 2-col sm+) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 pt-4 border-t border-white/10">
                    <div className="bg-white/[0.05] px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between sm:block overflow-hidden gap-2">
                      <span className="text-[10px] uppercase font-bold text-slate-300 block shrink-0">
                        {copy.pass.fields.position}
                      </span>
                      <span className="font-semibold text-white text-xs truncate">
                        {copy.pass.positionShort[submittedApp.position]}
                      </span>
                    </div>
                    <div className="bg-white/[0.05] px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between sm:block overflow-hidden gap-2">
                      <span className="text-[10px] uppercase font-bold text-slate-300 block shrink-0">
                        {copy.pass.fields.squadLevel}
                      </span>
                      <span className="font-semibold text-amber-200 text-xs truncate">
                        {copy.pass.levelName[submittedApp.level]}
                      </span>
                    </div>
                    <div className="bg-white/[0.05] px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between sm:block overflow-hidden gap-2">
                      <span className="text-[10px] uppercase font-bold text-slate-300 block shrink-0">
                        {copy.pass.fields.heightWeight}
                      </span>
                      <span className="font-mono font-bold text-white text-xs">
                        {submittedApp.height}cm · {submittedApp.weight}kg
                      </span>
                    </div>
                    <div className="bg-white/[0.05] px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between sm:block overflow-hidden gap-2">
                      <span className="text-[10px] uppercase font-bold text-slate-300 block shrink-0">
                        {copy.pass.fields.spikeBlock}
                      </span>
                      <span className="font-mono font-bold text-orange-300 text-xs">
                        {submittedApp.spikeReach}cm / {submittedApp.blockReach}cm
                      </span>
                    </div>
                    <div className="bg-white/[0.05] px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between sm:block overflow-hidden gap-2">
                      <span className="text-[10px] uppercase font-bold text-slate-300 block shrink-0">
                        {copy.pass.fields.tacticalSystem}
                      </span>
                      <span className="font-mono font-bold text-amber-300 text-xs">
                        {copy.pass.rotationValue[submittedApp.rotationKnowledge]}
                      </span>
                    </div>
                    <div className="bg-white/[0.05] px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between sm:block overflow-hidden gap-2">
                      <span className="text-[10px] uppercase font-bold text-slate-300 block shrink-0">
                        {copy.pass.fields.applicationId}
                      </span>
                      <span className="font-mono font-bold text-white text-xs truncate">
                        {submittedApp.id}
                      </span>
                    </div>
                  </div>
                </div>

                {/* VietQR Club Entry Fee Info (synced with Resend Email QR) */}
                {submittedApp.paymentStatus !== 'FREE' && clubEntryFee > 0 && (
                  <div className="dva-glass-card !rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
                    <img
                      src={clubEntryQrUrl}
                      alt={copy.pass.qrAlt}
                      className="w-28 h-28 rounded-xl bg-white p-1 shrink-0 object-contain"
                    />
                    <div className="space-y-1.5 text-center sm:text-left text-xs min-w-0">
                      <div className="inline-flex items-center gap-1.5 text-orange-300 font-bold">
                        <QrCode className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {copy.pass.qrFeePrefix} {clubEntryFee.toLocaleString('vi-VN')} {copy.pass.qrFeeUnit}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        MB Bank · <strong className="font-mono text-white">0002090671521</strong> · <strong>HOANG QUOC DUY</strong>
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/"
                    onClick={handleClosePass}
                    className="py-2.5 px-4 rounded-full font-bold text-xs text-white bg-gradient-to-r from-red-600 to-orange-500 hover:brightness-110 shadow-lg inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Home className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.pass.btnHome}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleRegisterAnother}
                    className="dva-glass-pill py-2.5 px-4 font-bold text-xs text-white hover:bg-white/15 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>{copy.pass.btnRegisterAnother}</span>
                  </button>
                  <Link
                    to="/services/court-map"
                    onClick={handleClosePass}
                    className="dva-glass-pill py-2.5 px-4 font-semibold text-xs text-slate-200 hover:text-white hover:bg-white/10 inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>{copy.pass.btnCourtMap}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="dva-glass-pill py-2.5 px-4 font-semibold text-xs text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.pass.btnPrint}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="relative">
          {isXmas && <XmasCardSnowCap />}
          <form
            onSubmit={handleSubmit}
            noValidate
            data-register-card="true"
            className={`relative overflow-hidden rounded-3xl bg-[#0b0d12]/90 md:backdrop-blur-xl border p-4 sm:p-8 ${
              isXmas ? 'border-slate-200/25 shadow-[0_0_28px_rgba(186,230,253,0.12)]' : 'border-white/12 shadow-2xl'
            }`}
          >
          {isXmas && <XmasFrostCorners />}

          <div className="relative z-10 space-y-5 sm:space-y-6">
          {isXmas && (
            <div className="flex items-center justify-between gap-2 pt-1 pl-1">
              <XmasMerryTag />
            </div>
          )}

          {/* Section 1: Basic Information */}
          <CheckoutStepper
            lang={lang}
            step1Label="Chọn đội hình / vị trí"
            step1SubtitleEn="Select Squad & Role"
            step2Label="Thông tin & Điều khoản"
            step2SubtitleEn="Details & Terms"
            step3Label="Thẻ Tryout & Email xác nhận"
            step3SubtitleEn="Tryout Pass & Email"
            currentStep={submittedApp ? 3 : formData.fullName.trim() ? 2 : 1}
            completed={Boolean(submittedApp)}
          />

          <div className="my-2 sm:my-4 space-y-3.5 sm:space-y-5">
            <h2 className={sectionHeaderClass}>
              <span className={sectionBadgeClass}>
                1
              </span>
              <span>{copy.section1Title}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label htmlFor="register-fullname" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5">
                  {copy.labels.fullName}
                </label>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10" />
                  <input
                    type="text"
                    name="fullName"
                    id="register-fullname"
                    autoComplete="name"
                    required
                    value={formData.fullName}
                    onChange={(e) => {
                      setFormData({ ...formData, fullName: e.target.value });
                      if (e.target.value.trim()) clearFieldError('fullName');
                    }}
                    placeholder={copy.placeholders.fullName}
                    className={`${glassInput(Boolean(fieldErrors.fullName), 'pl-10 pr-3.5')} min-h-[48px] h-[48px] text-[16px] sm:text-sm`}
                  />
                </div>
                {getFieldError('fullName') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('fullName')}</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="register-dob" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5">
                  {copy.labels.dob}
                </label>
                <div className="relative flex items-center">
                  <Calendar className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10" />
                  <input
                    type="date"
                    id="register-dob"
                    required
                    value={formData.dob}
                    onChange={(e) => {
                      setFormData({ ...formData, dob: e.target.value });
                      if (e.target.value) clearFieldError('dob');
                    }}
                    className={`${glassInput(Boolean(fieldErrors.dob), 'pl-11 pr-4')} appearance-none [-webkit-appearance:none] min-h-[48px] h-[48px] w-full flex items-center text-[16px] sm:text-sm font-sans tabular-nums [color-scheme:dark]`}
                  />
                </div>
                {getFieldError('dob') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('dob')}</span>
                  </p>
                )}
              </div>

              {/* Position Quick-Select Glass Pills */}
              <div className="sm:col-span-2">
                <span id="register-position-label" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1.5 sm:mb-2">
                  {copy.labels.position}
                </span>
                <div
                  role="group"
                  aria-labelledby="register-position-label"
                  className="flex flex-wrap gap-2"
                >
                  {POSITION_ORDER.map((pos) => {
                    const isSelected = formData.position === pos;
                    return (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setFormData({ ...formData, position: pos })}
                        aria-pressed={isSelected}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer active:scale-[0.98] ${
                          isSelected
                            ? isXmas
                              ? 'border-amber-400/60 bg-gradient-to-r from-rose-900/50 via-red-800/40 to-amber-600/25 text-amber-50 shadow-[inset_0_1px_0_rgba(254,243,199,0.22),0_0_20px_rgba(245,158,11,0.22)]'
                              : 'border-orange-500/60 bg-orange-500/15 text-white shadow-[0_0_20px_rgba(249,115,22,0.2)]'
                            : isXmas
                              ? 'bg-[#14171f]/90 border-amber-200/[0.14] text-slate-300 hover:bg-[#191d28] hover:border-amber-300/30 hover:text-amber-50'
                              : 'bg-[#14171f]/90 border-white/12 text-slate-300 hover:bg-[#191d28] hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <span className={`font-extrabold tracking-wide ${isSelected ? (isXmas ? 'text-amber-300' : 'text-orange-300') : 'text-slate-400'}`}>
                          {pos}
                        </span>
                        <span className="opacity-40">·</span>
                        <span>{copy.positions[pos]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Glass Popover Dropdown: Squad Level */}
              <div className="sm:col-span-2" ref={levelDropdownRef}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span id="register-level-label" className="block text-xs sm:text-sm font-medium text-slate-300">
                    {copy.labels.level}
                  </span>
                  <Link
                    to="/information/skill-levels"
                    className="rounded-full bg-orange-500/10 border border-orange-500/30 hover:bg-orange-500/20 px-3 py-1 text-xs font-medium text-orange-200 hover:text-white transition-all duration-200 inline-flex items-center gap-1"
                  >
                    <span>{copy.labels.usavInlineLink}</span>
                  </Link>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    id="register-level"
                    aria-labelledby="register-level-label"
                    aria-haspopup="listbox"
                    aria-expanded={levelMenuOpen}
                    onClick={() => setLevelMenuOpen((open) => !open)}
                    className={`${glassInput(false, 'px-3.5')} flex items-center justify-between gap-3 text-left cursor-pointer ${
                      levelMenuOpen ? '!border-orange-500/60 !bg-white/[0.07] ring-4 ring-orange-500/10' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white text-sm">{selectedLevelOption.title}</span>
                        <span className="text-[11px] font-semibold text-orange-300 bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 rounded-full">
                          {selectedLevelOption.usav}
                        </span>
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-400 truncate mt-0.5">
                        {selectedLevelOption.desc}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                        levelMenuOpen ? 'rotate-180 text-orange-400' : 'text-slate-400'
                      }`}
                    />
                  </button>

                  {levelMenuOpen && (
                    <div
                      role="listbox"
                      aria-labelledby="register-level-label"
                      className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#0E1118]/98 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.8)] z-50 p-1.5 space-y-1 animate-in fade-in"
                    >
                      {LEVEL_ORDER.map((lvl) => {
                        const opt = copy.levels[lvl];
                        const isSelected = formData.level === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setFormData({ ...formData, level: lvl });
                              setLevelMenuOpen(false);
                            }}
                            className={`w-full px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-orange-500/15 border-orange-500/40 text-white'
                                : 'bg-transparent border-transparent text-slate-200 hover:bg-white/[0.06] hover:border-white/10'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-xs sm:text-sm text-white">{opt.title}</span>
                                <span className="text-[10px] sm:text-[11px] font-semibold text-orange-300 bg-white/[0.06] px-2 py-0.5 rounded-md">
                                  {opt.usav}
                                </span>
                              </div>
                              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 leading-snug">
                                {opt.desc}
                              </p>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-orange-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Unified Bottom Row: Jersey (#) + Gender + Hometown */}
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-4">
                <div className="md:col-span-3">
                  <label htmlFor="register-jersey" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5 whitespace-nowrap">
                    {copy.labels.desiredJerseyNumber}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none select-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                      #
                    </span>
                    <input
                      type="text"
                      id="register-jersey"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={formData.desiredJerseyNumber}
                      onKeyDown={(e) => handleNumericKeyDown(e, 'desiredJerseyNumber')}
                      onChange={(e) => handleNumericInput('desiredJerseyNumber', e.target.value)}
                      placeholder={copy.placeholders.desiredJerseyNumber}
                      className={`${glassInput(Boolean(fieldErrors.desiredJerseyNumber), 'pl-8 pr-3.5')} h-[46px] font-sans tabular-nums appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                      style={{ MozAppearance: 'textfield' }}
                    />
                  </div>
                  {getFieldError('desiredJerseyNumber') && (
                    <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{getFieldError('desiredJerseyNumber')}</span>
                    </p>
                  )}
                </div>

                <div className="md:col-span-4">
                  <span id="register-gender-label" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5 whitespace-nowrap">
                    {copy.labels.gender}
                  </span>
                  <div
                    role="group"
                    aria-labelledby="register-gender-label"
                    className="grid grid-cols-2 gap-2"
                  >
                    {GENDER_ORDER.map((g) => {
                      const isSelected = formData.gender === g;
                      const opt = copy.genders[g];
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, gender: g });
                            clearFieldError('gender');
                          }}
                          aria-pressed={isSelected}
                          className={`h-[46px] inline-flex items-center justify-center gap-1.5 px-3 rounded-2xl border text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer active:scale-[0.98] ${
                            isSelected
                              ? 'border-orange-500/60 bg-orange-500/15 text-white shadow-[0_0_20px_rgba(249,115,22,0.2)]'
                              : fieldErrors.gender
                                ? 'bg-[#14171f]/90 border-red-500/70 text-slate-300 hover:bg-[#191d28] hover:text-white'
                                : 'bg-[#14171f]/90 border-white/12 text-slate-300 hover:bg-[#191d28] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <span
                            className={`text-sm font-extrabold leading-none ${
                              isSelected
                                ? 'text-orange-300'
                                : g === 'MALE'
                                  ? 'text-sky-400'
                                  : 'text-pink-400'
                            }`}
                          >
                            {opt.symbol}
                          </span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {getFieldError('gender') && (
                    <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{getFieldError('gender')}</span>
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 md:col-span-5">
                  <label htmlFor="register-hometown" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5 whitespace-nowrap">
                    {copy.labels.hometownCountry}
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      id="register-hometown"
                      required
                      value={formData.hometownCountry}
                      onChange={(e) => {
                        setFormData({ ...formData, hometownCountry: e.target.value });
                        if (e.target.value.trim()) clearFieldError('hometownCountry');
                      }}
                      placeholder={copy.placeholders.hometownCountry}
                      className={`${glassInput(Boolean(fieldErrors.hometownCountry), 'pl-10 pr-3.5')} h-[46px]`}
                    />
                  </div>
                  {getFieldError('hometownCountry') && (
                    <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{getFieldError('hometownCountry')}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Physical Metrics */}
          <div className="my-2 sm:my-4 space-y-3.5 sm:space-y-5">
            <h2 className={sectionHeaderClass}>
              <span className={sectionBadgeClass}>
                2
              </span>
              <span>{copy.section2Title}</span>
            </h2>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="flex flex-col">
                <label htmlFor="register-height" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5 leading-snug">
                  {copy.labels.height}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="register-height"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={formData.height}
                    onKeyDown={(e) => handleNumericKeyDown(e, 'height')}
                    onChange={(e) => handleNumericInput('height', e.target.value)}
                    placeholder={copy.placeholders.height}
                    className={`${glassInput(Boolean(fieldErrors.height), 'pl-3.5 pr-12')} font-sans tabular-nums font-semibold appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    style={{ MozAppearance: 'textfield' }}
                  />
                  <span className="pointer-events-none select-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 bg-white/[0.06] px-2 py-0.5 rounded-md">
                    cm
                  </span>
                </div>
                {getFieldError('height') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-semibold flex items-center gap-1 animate-in fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('height')}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col">
                <label htmlFor="register-weight" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5 leading-snug">
                  {copy.labels.weight}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="register-weight"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={formData.weight}
                    onKeyDown={(e) => handleNumericKeyDown(e, 'weight')}
                    onChange={(e) => handleNumericInput('weight', e.target.value)}
                    placeholder={copy.placeholders.weight}
                    className={`${glassInput(Boolean(fieldErrors.weight), 'pl-3.5 pr-12')} font-sans tabular-nums font-semibold appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    style={{ MozAppearance: 'textfield' }}
                  />
                  <span className="pointer-events-none select-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 bg-white/[0.06] px-2 py-0.5 rounded-md">
                    kg
                  </span>
                </div>
                {getFieldError('weight') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-semibold flex items-center gap-1 animate-in fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('weight')}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col">
                <label htmlFor="register-spike" className="block text-xs sm:text-sm font-medium text-rose-400 mb-1 sm:mb-1.5 leading-snug">
                  {copy.labels.spikeReach}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="register-spike"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={formData.spikeReach}
                    onKeyDown={(e) => handleNumericKeyDown(e, 'spikeReach')}
                    onChange={(e) => handleNumericInput('spikeReach', e.target.value)}
                    placeholder={copy.placeholders.spikeReach}
                    className={`${glassInput(Boolean(fieldErrors.spikeReach), 'pl-3.5 pr-12')} font-sans tabular-nums font-semibold !text-rose-300 appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    style={{ MozAppearance: 'textfield' }}
                  />
                  <span className="pointer-events-none select-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 bg-white/[0.06] px-2 py-0.5 rounded-md">
                    cm
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1 leading-snug">
                  {copy.labels.spikeReachHint}
                </p>
                {getFieldError('spikeReach') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-semibold flex items-center gap-1 animate-in fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('spikeReach')}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col">
                <label htmlFor="register-block" className="block text-xs sm:text-sm font-medium text-orange-400 mb-1 sm:mb-1.5 leading-snug">
                  {copy.labels.blockReach}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="register-block"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={formData.blockReach}
                    onKeyDown={(e) => handleNumericKeyDown(e, 'blockReach')}
                    onChange={(e) => handleNumericInput('blockReach', e.target.value)}
                    placeholder={copy.placeholders.blockReach}
                    className={`${glassInput(Boolean(fieldErrors.blockReach), 'pl-3.5 pr-12')} font-sans tabular-nums font-semibold !text-orange-300 appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    style={{ MozAppearance: 'textfield' }}
                  />
                  <span className="pointer-events-none select-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 bg-white/[0.06] px-2 py-0.5 rounded-md">
                    cm
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1 leading-snug">
                  {copy.labels.blockReachHint}
                </p>
                {getFieldError('blockReach') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-semibold flex items-center gap-1 animate-in fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('blockReach')}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Tactical Rotation & Contact */}
          <div className="my-2 sm:my-4 space-y-3.5 sm:space-y-5">
            <h2 className={sectionHeaderClass}>
              <span className={sectionBadgeClass}>
                3
              </span>
              <span>{copy.section3Title}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs sm:text-sm font-medium text-slate-300 mb-1.5 sm:mb-2">
                  {copy.labels.rotationKnowledge}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {copy.rotations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, rotationKnowledge: item.id })}
                      aria-pressed={formData.rotationKnowledge === item.id}
                      className={`dva-glass-pill !rounded-2xl p-3.5 text-left transition-all cursor-pointer ${
                        formData.rotationKnowledge === item.id
                          ? isXmas
                            ? '!border-amber-400/65 !bg-gradient-to-br from-rose-900/45 via-red-800/35 to-amber-500/25 text-amber-50 shadow-[inset_0_1px_0_rgba(254,243,199,0.2),0_8px_22px_rgba(217,119,6,0.22)]'
                            : '!border-orange-500/70 !bg-gradient-to-br from-orange-500/20 to-rose-600/20 text-white shadow-lg shadow-orange-950/30'
                          : isXmas
                            ? '!bg-[#14171f]/90 !border-amber-200/[0.14] hover:!border-amber-300/30 hover:!bg-[#191d28] text-slate-300 hover:text-amber-50'
                            : '!bg-[#14171f]/90 !border-white/12 hover:!bg-[#191d28] text-slate-300 hover:text-white'
                      }`}
                    >
                      <div className="font-bold text-xs sm:text-sm">{item.label}</div>
                      <div className="text-[10px] sm:text-xs text-slate-400 mt-1">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="register-email" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5">
                  {copy.labels.gmail}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    name="email"
                    id="register-email"
                    autoComplete="email"
                    required
                    value={formData.gmail}
                    onChange={(e) => {
                      setFormData({ ...formData, gmail: e.target.value });
                      if (e.target.value.trim()) clearFieldError('gmail');
                    }}
                    placeholder={copy.placeholders.gmail}
                    className={glassInput(Boolean(fieldErrors.gmail), 'pl-10 pr-3.5')}
                  />
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1 leading-snug">
                  {copy.labels.gmailHint}
                </p>
                {getFieldError('gmail') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('gmail')}</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="register-tel" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5">
                  {copy.labels.zalo}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    name="tel"
                    id="register-tel"
                    autoComplete="tel"
                    required
                    value={formData.zalo}
                    onChange={(e) => {
                      setFormData({ ...formData, zalo: e.target.value });
                      if (e.target.value.trim()) clearFieldError('zalo');
                    }}
                    placeholder={copy.placeholders.zalo}
                    className={`${glassInput(Boolean(fieldErrors.zalo), 'pl-10 pr-3.5')} font-sans tabular-nums`}
                  />
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1 leading-snug">
                  {copy.labels.zaloHint}
                </p>
                {getFieldError('zalo') && (
                  <p className="text-red-400 text-[11px] sm:text-xs mt-1 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFieldError('zalo')}</span>
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="register-instagram" className="block text-xs sm:text-sm font-medium text-slate-300 mb-1 sm:mb-1.5">
                  {copy.labels.instagram}
                </label>
                <input
                  type="text"
                  id="register-instagram"
                  value={formData.instagram}
                  onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                  placeholder={copy.placeholders.instagram}
                  className={glassInput()}
                />
              </div>
            </div>
          </div>

          {formAlert && (
            <div
              role="alert"
              className="rounded-2xl bg-red-500/10 border border-red-500/40 px-4 py-3 text-xs sm:text-sm text-red-300 font-medium flex items-start gap-2.5 animate-in fade-in"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 min-w-0 flex-1">
                <p>{formAlert === 'submitFailed' && submitErrorDetail ? submitErrorDetail : copy.formAlerts[formAlert]}</p>
                {formAlert === 'validation' && Object.keys(fieldErrors).length > 0 && (
                  <ul className="space-y-1 pt-0.5 text-[11px] sm:text-xs text-red-200/90">
                    {FIELD_ORDER.filter((f) => Boolean(fieldErrors[f])).map((f) => {
                      const errText = getFieldError(f);
                      return (
                        <li key={f}>
                          <button
                            type="button"
                            onClick={() => scrollToField(f)}
                            className="text-left underline decoration-red-400/50 underline-offset-2 hover:text-white transition-colors cursor-pointer"
                          >
                            <span className="font-bold text-red-100">{getFieldLabel(f)}:</span>{' '}
                            <span>{errText}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {formAlert === 'submitFailed' && (
                  <p className="text-[11px] text-red-200/80 leading-relaxed">
                    {copy.inAppBrowserHintPrefix}
                    <strong className="text-white">{copy.inAppBrowserHintAction}</strong>.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="space-y-3">
            <TermsConsentCheckbox
              lang={lang}
              checked={termsAgreed}
              onChange={(v) => { setTermsAgreed(v); if (v) setTermsError(false); }}
              error={termsError}
            />
            <div className="relative">
              {isXmas && <XmasButtonSnowRim />}
              <button
                type="submit"
                disabled={isSubmitting || !termsAgreed}
                className={`group/submit relative overflow-hidden w-full flex items-center justify-center gap-3 py-3.5 px-6 rounded-full text-white active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ${
                  isXmas
                    ? 'bg-gradient-to-r from-[#991B1B] via-[#C2410C] to-[#D97706] hover:brightness-110 border border-amber-200/35 shadow-[inset_0_1px_0_rgba(254,243,199,0.38),0_10px_30px_rgba(217,119,6,0.36)]'
                    : 'bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_28px_rgba(249,115,22,0.35)]'
                }`}
              >
                {isXmas && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full group-hover/submit:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-amber-100/25 to-transparent"
                  />
                )}
                {isSubmitting ? (
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <span className="text-sm font-bold tracking-wide uppercase leading-tight">
                      {copy.submitLoading}
                    </span>
                    <span className="text-xs font-medium text-white/90 leading-tight">
                      {copy.submitLoadingSub}
                    </span>
                  </div>
                ) : (
                  <span className="relative z-10 inline-flex items-center gap-3">
                    {isXmas ? (
                      <XmasSubmitAntlers>
                        <UserPlus className="w-5 h-5 flex-shrink-0 text-amber-100" />
                      </XmasSubmitAntlers>
                    ) : (
                      <UserPlus className="w-5 h-5 flex-shrink-0" />
                    )}
                    <span className="text-sm font-bold tracking-wide uppercase leading-tight text-white">
                      {copy.submitIdle}
                    </span>
                  </span>
                )}
              </button>
            </div>

            <CheckoutReconcileNote
              lang={lang}
              text={
                lang === 'vi'
                  ? 'Hệ thống tự động cấp Thẻ Tryout điện tử và gửi email xác nhận kèm hướng dẫn chi tiết ngay sau khi bạn hoàn tất đăng ký.'
                  : 'Our system automatically issues your digital Tryout Pass and sends a confirmation email with detailed instructions upon registration.'
              }
            />

            <p className="text-center text-[11px] sm:text-xs text-slate-400/90 leading-relaxed px-2">
              {copy.inAppBrowserHintPrefix}
              <span className="text-slate-200 font-semibold">{copy.inAppBrowserHintAction}</span>.
            </p>
          </div>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
};
