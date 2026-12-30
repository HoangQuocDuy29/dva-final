import { CoachProfile, TrainingCourse } from '../types';
import { formatCourseScheduleSummary, TrainingPackageType } from './trainingPackages';

export type TrainingLang = 'vi' | 'en';

const PACKAGE_TYPE_LABELS: Record<TrainingPackageType, [string, string]> = {
  FULL_TEAM_SCRIMMAGE: ['Full Team Scrimmage', 'Đấu Tập Nguyên Đội'],
  OPEN_SCRIMMAGE: ['Open / Individual Scrimmage', 'Đấu Tập Vãng Lai Cá Nhân'],
  PRIVATE_COACHING: ['Private 1-on-1 Coaching', 'Huấn Luyện Kèm Riêng 1-1'],
  GROUP_TRAINING: ['Group Training', 'Huấn Luyện Theo Nhóm'],
};

export const getLocalizedPackageTypeLabel = (type: TrainingPackageType, lang: TrainingLang): string =>
  PACKAGE_TYPE_LABELS[type][lang === 'vi' ? 1 : 0];

export function getLocalizedPriceUnitLabel(course: TrainingCourse, lang: TrainingLang = 'en'): string {
  const isVi = lang === 'vi';
  const raw = (course.priceUnit || '').trim().toLowerCase();
  if (raw) {
    const gm = raw.match(/group\s*\(([\d\s–-]+)\s*(?:players?|người)\)\s*(?:\/\s*(\d+)[-\s]*(?:min|phút))?/i);
    if (gm) {
      const [range, mins] = [gm[1].trim(), gm[2]];
      return isVi
        ? mins ? `/ nhóm (${range} người) / buổi ${mins} phút` : `/ nhóm (${range} người) / buổi`
        : mins ? `/ group (${range} players) / ${mins}-min session` : `/ group (${range} players) / session`;
    }
    if (raw.includes('team') || raw.includes('đội')) {
      return isVi
        ? raw.includes('6') ? '/ đội / buổi (6–10 người)' : '/ đội / buổi'
        : raw.includes('6') ? '/ team / session (6–10 players)' : '/ team / session';
    }
    if (raw.includes('group') || raw.includes('nhóm')) return isVi ? '/ nhóm / buổi' : '/ group / session';
    if (raw.includes('booking') || raw.includes('lượt đặt')) return isVi ? '/ buổi / lượt đặt sân' : '/ session / booking';
    if (raw.includes('2-hour') || raw.includes('2 tiếng') || raw.includes('2 giờ')) return isVi ? '/ học viên / buổi 2 tiếng' : '/ person / 2-hour session';
    if (raw.includes('tháng') || raw.includes('month')) return isVi ? '/ tháng' : '/ month';
    if (raw.includes('năm') || raw.includes('year')) return isVi ? '/ năm' : '/ year';
    if (raw.includes('khóa') || raw.includes('course')) return isVi ? '/ khóa' : '/ course';
    if (/buổi|session|player|person|người/.test(raw)) return isVi ? '/ người / buổi' : '/ player / session';
    const unit = course.priceUnit!.trim();
    return unit.startsWith('/') ? unit : `/ ${unit}`;
  }
  const isYearly = /annual|1-year|year/i.test(`${course.id || ''} ${course.title || ''}`) || course.price >= 10_000_000;
  return isYearly ? (isVi ? '/ năm' : '/ year') : (isVi ? '/ người / buổi' : '/ player / session');
}

export function localizeScheduleText(raw?: string | null, lang: TrainingLang = 'en'): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (lang === 'vi') {
    if (/flexible scheduling on request/i.test(s)) return 'Linh hoạt sắp xếp khung giờ theo yêu cầu của đội';
    if (/scheduled with founder/i.test(s)) return 'Linh hoạt sắp xếp lịch trực tiếp cùng Nhà sáng lập CLB';
    if (/flexible custom(ized)? (scheduling|time slot)|coordinate flexible schedule/i.test(s)) return 'Linh hoạt sắp xếp lịch trực tiếp cùng HLV';
    return s
      .replace(/\b(Evenings?|Afternoons?|Mornings?)\b/gi, '')
      .replace(/\bMonday\b/gi, 'Thứ 2').replace(/\bTuesday\b/gi, 'Thứ 3').replace(/\bWednesday\b/gi, 'Thứ 4')
      .replace(/\bThursday\b/gi, 'Thứ 5').replace(/\bFriday\b/gi, 'Thứ 6').replace(/\bSaturday\b/gi, 'Thứ 7').replace(/\bSunday\b/gi, 'Chủ Nhật')
      .replace(/\bMon\b/g, 'Thứ 2').replace(/\bTue\b/g, 'Thứ 3').replace(/\bWed\b/g, 'Thứ 4')
      .replace(/\bThu\b/g, 'Thứ 5').replace(/\bFri\b/g, 'Thứ 6').replace(/\bSat\b/g, 'Thứ 7').replace(/\bSun\b/g, 'Chủ Nhật')
      .replace(/(Thứ\s*[2-7]|Chủ\s*Nhật)\s*[-–]\s*(?=Thứ\s*[2-7]|Chủ\s*Nhật)/g, '$1 • ')
      .replace(/(Thứ\s*[2-7]|Chủ\s*Nhật)\s*[-–]\s*(?=Thứ\s*[2-7]|Chủ\s*Nhật)/g, '$1 • ')
      .replace(/\s*&\s*/g, ' • ').replace(/\s{2,}/g, ' ').trim();
  }
  if (/linh hoạt.*yêu cầu/i.test(s)) return 'Flexible scheduling on request';
  if (/linh hoạt.*nhà sáng lập/i.test(s)) return 'Flexible customized time slot scheduled with Founder';
  if (/linh hoạt sắp xếp/i.test(s)) return 'Flexible custom schedule coordinated directly with Coach';
  return s
    .replace(/Chủ\s*Nhật|\bCN\b/gi, 'Sun')
    .replace(/Thứ\s*(2|Hai)|\bT2\b/gi, 'Mon').replace(/Thứ\s*(3|Ba)|\bT3\b/gi, 'Tue').replace(/Thứ\s*(4|Tư)|\bT4\b/gi, 'Wed')
    .replace(/Thứ\s*(5|Năm)|\bT5\b/gi, 'Thu').replace(/Thứ\s*(6|Sáu)|\bT6\b/gi, 'Fri').replace(/Thứ\s*(7|Bảy)|\bT7\b/gi, 'Sat')
    .replace(/\s{2,}/g, ' ').trim();
}

export function formatLocalizedScheduleSummary(schedule?: string | null, lang: TrainingLang = 'en'): string | null {
  const viSummary = formatCourseScheduleSummary(schedule);
  if (!viSummary) return null;
  return lang === 'vi' ? viSummary : `Schedule: ${localizeScheduleText(viSummary.replace(/^Lịch đấu:\s*/i, ''), 'en')}`;
}

export function localizeDurationText(raw?: string | null, lang: TrainingLang = 'en'): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const low = s.toLowerCase().replace(/\s+/g, '');
  if (low === '/player/session' || low === '/session') return lang === 'vi' ? '2.5 tiếng / buổi' : '2.5 hours / session';
  if (/^1\s*tuần\s*\(1\s*buổi\)$/i.test(s)) return lang === 'vi' ? '2 tiếng / buổi (1 buổi)' : '2 hours / session (1 session)';
  if (/^1\s*(year|năm)$/i.test(s)) return lang === 'vi' ? '1 năm' : '1 year';
  if (lang === 'vi') {
    return s
      .replace(/^(\d+(?:[.,]\d+)?)h\s*\/\s*session$/i, '$1 tiếng / buổi')
      .replace(/^(\d+(?:[.,]\d+)?)h$/i, '$1 tiếng')
      .replace(/of competitive matchplay/i, 'đấu tập thực chiến')
      .replace(/of balanced matchplay/i, 'giao lưu chia đội cân bằng')
      .replace(/position-specific scrimmage/i, 'đấu tập cố định vị trí sở trường')
      .replace(/with full-time coach care/i, 'kèm sát kỹ thuật suốt buổi')
      .replace(/regulation tournament friendly/i, 'đấu giao hữu chuẩn giải đấu')
      .replace(/dedicated private session/i, 'tập kèm riêng chuyên biệt')
      .replace(/dedicated 1-on-1 session/i, 'kèm riêng 1-1 trực tiếp cùng HLV')
      .replace(/\b(\d+)-minute\b/gi, '$1 phút').replace(/\b(\d+)-hour\b/gi, '$1 tiếng')
      .replace(/\s*\/\s*session\b/gi, ' / buổi').replace(/\b(hours?|hrs?)\b/gi, 'tiếng').replace(/\bminutes?\b/gi, 'phút');
  }
  return s
    .replace(/^(\d+(?:[.,]\d+)?)h\s*\/\s*session$/i, '$1 hours / session')
    .replace(/^(\d+(?:[.,]\d+)?)h$/i, '$1 hours')
    .replace(/\s*\/\s*buổi\b/gi, ' / session').replace(/tiếng|giờ/gi, 'hours').replace(/phút/gi, 'minutes');
}

const LEVEL_BADGE_MAP: Record<string, [string, string]> = {
  'open scrimmage': ['Open Scrimmage', 'Đấu Tập Vãng Lai'],
  'position specialist': ['Position Specialist', 'Chuyên Biệt Vị Trí'],
  'vip progression': ['VIP Progression', 'Kèm Sát Nâng Trình'],
  'squad package': ['Squad Package', 'Gói Nguyên Đội'],
  'group training': ['Group Training', 'Huấn Luyện Theo Nhóm'],
  'private 1-on-1 intensive': ['Private 1-on-1 Intensive', 'Kèm Riêng 1-1 Chuyên Sâu'],
  junior: ['Junior / Intermediate', 'Trung Cấp (Junior)'],
  senior: ['Senior / Advanced', 'Nâng Cao (Senior)'],
  youth: ['Youth / Fundamentals', 'Cơ Bản (Youth)'],
};

export function localizeCourseLevelBadge(raw?: string | null, lang: TrainingLang = 'en'): string {
  const s = String(raw || '').trim();
  const hit = LEVEL_BADGE_MAP[s.toLowerCase()];
  return hit ? hit[lang === 'vi' ? 1 : 0] : s;
}

const PHRASE_PAIRS: ReadonlyArray<readonly [string, string]> = [
  // Tags
  ['MOST POPULAR', 'PHỔ BIẾN NHẤT'], ['CASUAL PASS LOCAL', 'VÉ VÃNG LAI THEO BUỔI'], ['CASUAL PASS JUNIOR', 'VÉ VÃNG LAI JUNIOR'],
  ['POPULAR CHOICE', 'ƯU TIÊN VỊ TRÍ'], ['GUIDED MATCHPLAY', 'ĐỘI TRƯỞNG KÈM SÁT'], ['VIP PROGRESSION', 'KÈM SÁT NÂNG TRÌNH'],
  ['TEAM PASS', 'VÉ NGUYÊN ĐỘI'], ['TEAM PACKAGE', 'GÓI NGUYÊN ĐỘI'], ['TEAM SCRIMMAGE PRO', 'GIAO ĐẤU CÙNG ĐỘI SENIOR'],
  ['GROUP TRAINING', 'HUẤN LUYỆN NHÓM'], ['PRIVATE 1-ON-1', 'KÈM RIÊNG 1-1'],
  ['HIGH SCHOOL GROUP', 'NHÓM HỌC SINH TRUNG HỌC'], ['HIGH SCHOOL VIP CARE', 'HỌC SINH · HLV KÈM SÁT'], ['STUDENT LEADERSHIP', 'THỦ LĨNH & QUẢN LÝ CLB'],

  // Titles (Live DB + Fallback)
  ['Open Scrimmage Matchplay (Senior)', 'Đấu Tập Vãng Lai Mở Rộng (Senior)'],
  ['Open Scrimmage Matchplay (Junior)', 'Đấu Tập Vãng Lai Mở Rộng (Junior)'],
  ['Scrimmage + Fixed Position', 'Đấu Tập + Cố Định Vị Trí Sở Trường'],
  ['Scrimmage + Fixed Position Selection', 'Đấu Tập + Cố Định Vị Trí Sở Trường'],
  ['Scrimmage + Position + Captain Care', 'Đấu Tập + Cố Định Vị Trí + Đội Trưởng Kèm Sát'],
  ['Scrimmage + Position + Dedicated Coaching Care', 'Đấu Tập + Cố Định Vị Trí + HLV Kèm Sát'],
  ['Full Team Scrimmage', 'Đấu Tập Giao Lưu Nguyên Đội (6–10 Người)'],
  ['Full Team Scrimmage Registration', 'Đăng Ký Giao Lưu Nguyên Đội (6–10 Người)'],
  ['Small Group Coaching (5–7 Players)', 'Huấn Luyện Nhóm Nhỏ Riêng (5–7 Học Viên)'],
  ['Small Group Coaching (3–5 Players)', 'Huấn Luyện Nhóm Nhỏ Riêng (3–5 Học Viên)'],
  ['Custom Small Group Coaching (3–5 Players)', 'Huấn Luyện Nhóm Nhỏ Chuyên Sâu (3–5 Học Viên)'],
  ['1-on-1 Private Coaching', 'Huấn Luyện Kèm Riêng 1-1 Chuyên Sâu'],
  ['1-on-1 Private Coaching & Fundamentals', 'Huấn Luyện Kèm Riêng 1-1 Cơ Bản & Chuyên Sâu'],
  ['High School Open Practice', 'Lớp Tập Bóng Chuyền Học Sinh Trung Học'],
  ['High School Guided Practice', 'Lớp Tập Học Sinh Trung Học (HLV Kèm Sát)'],
  ['Senior Squad Sparring & Tactical Scrimmage', 'Giao Đấu Chiến Thuật Cùng Đội DVA Senior'],
  ['Student Club Lead & Manager (1-Year Pass)', 'Chương Trình Quản Lý & Thủ Lĩnh CLB Học Sinh (1 Năm)'],

  // Target Audiences (Live DB)
  ['Drop-in players & beginners looking for friendly matchplay', 'Khách vãng lai & người chơi phong trào muốn giao lưu cọ xát vui vẻ'],
  ['Players wanting dedicated matchplay at their preferred position', 'Người chơi muốn đấu tập xuyên suốt tại đúng vị trí sở trường mong muốn'],
  ['Players wanting fixed-position matchplay with real-time captain guidance', 'Người chơi muốn cố định vị trí và được Đội trưởng hướng dẫn chiến thuật trực tiếp trên sân'],
  ['For pre-formed teams (6 to 10 players) joining scrimmage sessions', 'Dành cho đội hình có sẵn (6–10 thành viên) đăng ký giao lưu cọ xát'],
  ['Groups of friends or teammates wanting focused skill training together', 'Nhóm bạn hoặc đồng đội muốn tập riêng chuyên sâu để nâng kỹ thuật cùng nhau'],
  ['Players wanting direct 1-on-1 instruction on fundamentals, mechanics, or specific position skills', 'Học viên muốn được HLV kèm trực tiếp 1-1 từ động tác căn bản đến kỹ năng chuyên sâu theo vị trí'],
  ['High school students wanting to train and practice drills with peers', 'Học sinh trung học muốn tập luyện bài bản và cọ xát cùng bạn bè đồng trang lứa'],
  ['High school students wanting dedicated coach guidance and continuous support during group practice', 'Học sinh trung học muốn có HLV theo sát hướng dẫn và chỉnh sửa kỹ thuật liên tục trong buổi tập nhóm'],
  ['High school & international school students seeking hands-on sports management experience and leadership credentials', 'Học sinh trung học & trường quốc tế muốn tích lũy kinh nghiệm điều hành CLB thể thao và chứng nhận lãnh đạo thực tế'],
  ['Teams & clubs looking for high-level scrimmage & tactical practice with Senior squad', 'Các đội bóng & CLB muốn cọ xát trình độ cao và rèn chiến thuật trực tiếp cùng đội hình DVA Senior'],
  ['Experienced club players fluent in 5-1 rotational tactics', 'VĐV phong trào trình độ tốt nắm vững luật xoay cầu 5-1'],
  ['Fundamental to intermediate players looking for balanced matchplay rallies', 'Người chơi trình độ cơ bản – trung bình khá muốn cọ xát thực chiến'],

  // Descriptions (Live DB + In-Page HowToJoin Modal Fallbacks)
  ['Join open social games on standard indoor courts. Great for drop-in players looking to sweat, enjoy friendly rallies, and rotate through all positions.', 'Tham gia các trận giao lưu cởi mở trên sân tiêu chuẩn trong nhà — phù hợp cho khách vãng lai muốn rèn sức khỏe, tận hưởng những pha bóng đẹp và luân phiên trải nghiệm mọi vị trí.'],
  ['Full open scrimmage experience with the added benefit of locking in your chosen position for the entire session—play Outside Hitter, Opposite, Setter, Middle, or Libero without rotational displacement.', 'Trải nghiệm trọn vẹn buổi đấu tập mở rộng với đặc quyền khóa cố định vị trí bạn chọn suốt cả buổi — chơi đúng Chủ công (OH), Đối chuyền (OP), Chuyền hai (S), Phụ công (MB) hoặc Libero mà không phải luân phiên đổi vị trí.'],
  ['The complete matchplay package: Play your preferred fixed position while having experienced team captains on the court guiding your rotations, court positioning, and sharing practical in-game tactics.', 'Gói trải nghiệm đấu tập toàn diện nhất: Cố định vị trí sở trường đồng thời có các Đội trưởng giàu kinh nghiệm trực tiếp đứng sân hướng dẫn đường chạy xoay cầu, vị trí bọc lót và chia sẻ chiến thuật thực chiến.'],
  ['Register your team (6 to 10 players) to play against other teams using standard rules and live scoring.', 'Đăng ký nguyên đội hình của bạn (6–10 thành viên) để thi đấu giao lưu cùng các đội ngang trình độ theo luật chuẩn và tính điểm trực tiếp.'],
  ["Private group session designed around your team's goals: pass-to-set transition, defensive coverage, spike footwork, or setting tempo.", 'Buổi tập nhóm riêng thiết kế sát theo mục tiêu của cả nhóm: chuyển trạng thái từ bước 1 sang chuyền hai, bọc lót phòng thủ, bước đà đập bóng hoặc nhịp phối hợp tấn công.'],
  ['Personalized 1-on-1 coaching focusing on your specific needs: movement fundamentals, 3-step approach footwork, arm-swing mechanics, jump timing, and ball contact.', 'Huấn luyện kèm riêng 1-1 cá nhân hóa theo đúng nhu cầu của học viên: bộ chân di chuyển căn bản, nhịp bước đà 3 bước, kỹ thuật mở vai vung tay, căn thời điểm bật nhảy và điểm tiếp xúc bóng.'],
  ['Structured group training session for high school players. Join other students to run coordinated passing, setting, and hitting drills with general session supervision.', 'Buổi tập nhóm bài bản dành cho học sinh trung học — cùng rèn luyện chuỗi bài tập đệm bước 1, chuyền hai và tấn công phối hợp dưới sự điều phối chung của cán bộ chuyên môn trên sân.'],
  ['Comprehensive group training paired with continuous personal coaching. Practice and play alongside fellow high school teammates while having a dedicated coach observing and assisting you anytime throughout the entire session.', 'Tập luyện theo nhóm kết hợp HLV kèm sát cá nhân xuyên suốt buổi tập — vừa tập bài phối hợp và đấu tập cùng bạn bè trung học, vừa có HLV quan sát và chỉnh sửa động tác ngay lập tức khi cần.'],
  ['A 1-year hands-on leadership program for students looking to gain practical sports management experience. You take on direct management responsibilities at DVA Volleyball Club—scheduling sessions, organizing teams, handling on-court logistics, and coordinating events—while enjoying full, unlimited access to play on court for the entire year.', 'Chương trình thực hành quản lý & lãnh đạo thể thao kéo dài 1 năm dành cho học sinh muốn tích lũy hồ sơ năng lực thực tế. Trực tiếp tham gia điều phối lịch tập, chia đội hình, hậu cần sân bãi và tổ chức sự kiện tại CLB DVA — đi kèm đặc quyền ra sân chơi không giới hạn suốt cả năm.'],
  ['All-inclusive 2-hour competitive scrimmage session against the DVA Senior squad. Package includes full indoor court rental, official refereeing, chilled bottled water, and tactical on-court rotation guidance from the team captain.', 'Trọn gói 2 tiếng giao đấu cọ xát chất lượng cao trực tiếp cùng đội hình DVA Senior — đã bao gồm chi phí sân trong nhà, trọng tài điều hành, nước suối ướp lạnh tại sân và hướng dẫn xoay cầu chiến thuật từ Đội trưởng Senior.'],
  ['Friendly, balanced matchplay for fundamental to intermediate players who grasp core 6v6 rules, positional movement, and steady rally control.', 'Buổi giao lưu cọ xát vui vẻ dành cho trình độ cơ bản – trung bình khá; người chơi nắm được luật thi đấu cơ bản, biết di chuyển theo vị trí và giữ bóng qua lưới ổn định.'],
  ['High-tempo friendly matchplay on FIVB Taraflex flooring & Mikasa V200W match balls — requires 5-1 rotation mastery and steady passing.', 'Trận đấu giao lưu vui vẻ nhưng level tốt & nhịp độ cao trên sân thảm Taraflex & bóng Mikasa V200W — yêu cầu nắm vững luật xoay cầu 5-1 và bắt bước 1 ổn định.'],
  ['Lock in your preferred specialist position throughout every set without rotational displacement (OH, OP, S, MB, or Libero).', 'Khóa cứng vị trí chuyên môn bạn yêu thích xuyên suốt toàn bộ các set đấu mà không phải luân phiên đổi vị trí (OH, OP, S, MB hoặc Libero).'],
  ['Complete matchplay experience: Guaranteed specialist position paired with dedicated Team Captain / Coach live rally-by-rally feedback.', 'Trải nghiệm đấu tập trọn vẹn nhất: Cố định vị trí sở trường kèm Đội trưởng / HLV theo sát từng pha bóng, chỉ ra lỗi kỹ thuật và điều chỉnh trực tiếp qua từng set đấu.'],

  // Benefits & Inclusions (Live DB)
  ['2.5 hours of open social scrimmage (19:00 - 21:20)', '2.5 tiếng đấu tập giao lưu cởi mở (19:00 - 21:20)'],
  ['Random team pairing & standard rotation', 'Chia đội cân bằng ngẫu nhiên & xoay vòng vị trí công bằng'],
  ['Court, net, and official Mikasa match balls provided', 'Đã bao gồm sân tiêu chuẩn, lưới thi đấu và bóng Mikasa chính hãng'],
  ['Pure matchplay only (no video review or personal coaching)', 'Tập trung 100% vào thi đấu giao lưu (không bao gồm kèm riêng hoặc phân tích video)'],
  ['2.5 hours of structured social scrimmage (19:00 - 21:20)', '2.5 tiếng đấu tập đội hình bài bản (19:00 - 21:20)'],
  ['Guaranteed locked position of choice (OH / OP / S / MB / L) throughout all games', 'Đảm bảo khóa cố định vị trí bạn chọn (OH / OP / S / MB / L) xuyên suốt mọi set đấu'],
  ['Balanced team setups ensuring realistic game flow and proper ball distribution', 'Sắp xếp đội hình cân bằng đảm bảo nhịp trận đấu thực tế và phân phối bóng hợp lý'],
  ['Pure matchplay focus (no personal coaching or video review)', 'Tập trung trải nghiệm thực chiến đúng vị trí (không kèm huấn luyện cá nhân)'],
  ['2.5 hours of continuous matchplay with guaranteed chosen position (OH / OP / S / MB / L)', '2.5 tiếng thi đấu liên tục với vị trí sở trường được khóa cố định (OH / OP / S / MB / L)'],
  ['Direct on-court guidance from experienced captains throughout the session', 'Đội trưởng giàu kinh nghiệm trực tiếp đứng sân hướng dẫn xuyên suốt buổi chơi'],
  ['Hands-on instructions on rotation shifts, coverage, and practical positioning', 'Chỉ dẫn tận tay cách chạy đổi vị trí xoay cầu, bọc lót và đứng vị trí phòng thủ hợp lý'],
  ['Real-time tips on reading the game, serving strategy, and game tempo', 'Góp ý tức thì ngay trong trận về đọc tình huống bóng, chiến thuật phát bóng và nhịp độ chơi'],
  ['Complimentary 1 bottle of Pocari Sweat', 'Tặng kèm 01 chai nước điện giải Pocari Sweat'],
  ['Flat rate for 6 to 10 players', 'Mức phí trọn gói cố định cho toàn đội từ 6 đến 10 thành viên'],
  ['Matchups paired with teams of similar level', 'Cáp kèo giao lưu với đội đối thủ có mặt bằng trình độ tương đương'],
  ['Referee, standard net, and Mikasa V200W balls provided', 'Trang bị sẵn trọng tài, lưới chuẩn và bóng thi đấu Mikasa V200W'],
  ['Full-match video recording available', 'Hỗ trợ quay lưu trữ video toàn bộ trận giao lưu cho đội'],
  ['Private court session for 5 to 7 players with zero outside participants', 'Sân tập riêng trọn vẹn cho nhóm 5–7 người, hoàn toàn không ghép người ngoài'],
  ['Private court session for 3 to 5 players with zero outside participants', 'Sân tập riêng trọn vẹn cho nhóm 3–5 người, hoàn toàn không ghép người ngoài'],
  ['2 full hours of structured drills and skill repetitions with dedicated coach', 'Giáo án bài tập chuyên sâu với tần suất chạm bóng lặp lại cao cùng HLV phụ trách riêng'],
  ['Focus customized to your group: serve receive, attack mechanics, setting, or defense', 'Nội dung tùy chỉnh theo mục tiêu nhóm: đỡ bước 1, kỹ thuật đập bóng, chuyền hai hoặc phòng thủ'],
  ['Complimentary Pocari Sweat and drinking water provided for the entire group', 'Tặng kèm nước điện giải Pocari Sweat và nước uống miễn phí cho cả nhóm'],
  ['Flexible training schedule coordinated directly with coach', 'Lịch tập linh hoạt sắp xếp trực tiếp theo khung giờ thuận tiện của học viên & HLV'],
  ['2 full hours of 1-on-1 coaching with dedicated coach attention', 'Trọn vẹn 2 tiếng kèm riêng 1-1 với 100% sự tập trung từ HLV chuyên môn'],
  ['Technique analysis and correction to prevent shoulder and wrist pain', 'Phân tích và chỉnh sửa chuẩn động tác kỹ thuật để phòng tránh đau vai & cổ tay'],
  ['Complimentary sports drink/water and light snacks provided', 'Phục vụ miễn phí nước thể thao / nước lọc và đồ ăn nhẹ bổ sung năng lượng'],
  ['Full training session on standard indoor courts with high school peers', 'Buổi tập trọn vẹn trên sân tiêu chuẩn trong nhà cùng các bạn học sinh trung học'],
  ['Structured team drill progression and open game scrimmages', 'Chuỗi bài tập kỹ thuật theo nhóm bài bản kết hợp đấu tập áp dụng vào trận'],
  ['General session coordination and drill setup by on-court staff (no 1-on-1 coach shadowing)', 'Điều phối buổi tập và tổ chức bài tập chung bởi cán bộ sân (không kèm 1-1 từng cá nhân)'],
  ['Drinking water and official Mikasa match balls provided', 'Cung cấp sẵn nước uống và bóng thi đấu Mikasa chính hãng tại sân'],
  ['Safe, supportive team environment to build match experience', 'Môi trường tập luyện an toàn, thân thiện và tích cực để tích lũy kinh nghiệm thi đấu'],
  ['Continuous on-court coach attention and technical assistance available at any time during the session', 'HLV túc trực theo sát trên sân và hỗ trợ kỹ thuật bất cứ lúc nào trong suốt buổi tập'],
  ['Real-time posture and mechanic corrections during both team drills and scrimmage games', 'Chỉnh sửa tư thế và động tác tức thì trong cả lúc tập bài kỹ thuật lẫn lúc đấu tập'],
  ['Immediate feedback on approach footwork, arm swing, passing platform, and court awareness', 'Phản hồi trực tiếp về bước đà, mở vai vung tay, mặt phẳng đệm bóng và tư duy quan sát sân'],
  ['Complimentary Pocari Sweat / sports drink and drinking water included', 'Bao gồm nước điện giải Pocari Sweat / nước thể thao và nước uống miễn phí'],
  ['1 full year of unlimited access to all open scrimmages, training sessions, and club court games', 'Đặc quyền tham gia không giới hạn suốt 1 năm toàn bộ các buổi đấu tập và sinh hoạt sân CLB'],
  ['Hands-on management role: arrange weekly session rosters, balance teams, and handle match coordination', 'Thực hành quản lý trực tiếp: sắp xếp danh sách buổi chơi hàng tuần, cân bằng đội hình và điều phối trận đấu'],
  ['Direct operational access to the club scheduling dashboard and player check-in workflow', 'Trực tiếp vận hành quy trình lên lịch buổi tập và điểm danh VĐV thực tế tại sân'],
  ['Mentorship from head organizers on sports operations, event planning, and dispute handling', 'Được Ban điều hành CLB cố vấn trực tiếp về vận hành thể thao, tổ chức giải đấu và xử lý tình huống'],
  ['Official DVA leadership certificate and personalized recommendation letter detailing practical management hours for college applications', 'Cấp chứng nhận lãnh đạo chính thức từ DVA và thư giới thiệu cá nhân hóa ghi rõ số giờ quản lý thực tế cho hồ sơ du học / đại học'],
  ['Complimentary official DVA club jersey, match balls access, and drinks during duties', 'Tặng áo đấu chính thức CLB DVA, sử dụng bóng thi đấu và nước uống miễn phí trong các ca trực'],
  ['Full 2-hour indoor vinyl court booking & official Mikasa V200W match balls included', 'Trọn gói 2 tiếng sân thảm tiêu chuẩn trong nhà & bóng thi đấu Mikasa V200W chính hãng'],
  ['Competitive scrimmage against the dedicated DVA Senior lineup', 'Thi đấu cọ xát cường độ cao trực tiếp với đội hình chính thức DVA Senior'],
  ['Bring up to 3 squads to rotate and play sets against the Senior team', 'Có thể mang tối đa tới 3 đội hình để luân phiên xoay vòng đấu các set cùng đội Senior'],
  ['Official referee on court managing live scoring and match regulation', 'Trọng tài chính thức đứng sân điều hành luật thi đấu và bảng điểm trực tiếp'],
  ['Direct tactical guidance and 5-1 / 6-2 rotation adjustments from Senior Captain', 'Đội trưởng Senior trực tiếp góp ý chiến thuật và tinh chỉnh hệ thống xoay cầu 5-1 / 6-2'],
  ['Complimentary chilled bottled water provided courtside for the entire squad', 'Phục vụ miễn phí nước đóng chai ướp lạnh ngay tại sân cho toàn bộ đội hình tham gia'],
  ["Flexible scheduling tailored directly to your team's requested time slot", 'Linh hoạt sắp xếp ngày giờ theo đúng khung thời gian đội bạn đề xuất'],
  ['2.5 hours of balanced, structured team matchplay', '2.5 tiếng chia đội giao lưu thực chiến cân bằng trình độ'],
  ['FIVB-standard Taraflex court & official Mikasa V200W match balls', 'Sân thảm tiêu chuẩn FIVB & bóng thi đấu Mikasa V200W'],
  ['Lineup balancing & dedicated match coordination throughout the session', 'Hỗ trợ xếp đội hình & điều phối trận đấu xuyên suốt buổi chơi'],

  // Coaches (All 5 Live DB Coaches + Youth Coach)
  ['DVA Club Founder & Team Captain', 'Nhà Sáng Lập & Đội Trưởng CLB DVA'],
  ['Head Coach & Founder', 'HLV Trưởng & Nhà Sáng Lập CLB'],
  ['Head Coach, DVA Volleyball Club', 'HLV Trưởng CLB Bóng Chuyền DVA'],
  ['Head Coach On-Court Mentorship', 'HLV Trưởng Trực Tiếp Kèm Sát Trên Sân'],
  ['5-1 System Coordinator', 'Điều Phối Hệ Thống Chiến Thuật 5-1'],
  ['Match Arbiter & Scrimmage Director', 'Trọng Tài & Điều Phối Giao Đấu'],
  ['Team Captain & Match Coordinator', 'Đội Trưởng & Điều Phối Trận Đấu'],
  ['Captain RGSV', 'Đội Trưởng Tuyển Bóng Chuyền RGSV'],
  ['5 Years Competitive Play · 3+ Years Club Management & Coaching', '5 năm thi đấu phong trào đỉnh cao · 3+ năm điều hành & huấn luyện CLB'],
  ['Tactical 5-1 Systems, Outside Hitting & Team Leadership', 'Hệ thống chiến thuật 5-1, Chủ công (OH) & Điều phối đội hình'],
  ['Founder and Captain of DVA Volleyball Club with over 5 years of competitive experience and 3+ years leading team operations and tournament coordination. Dedicated to player development, game tempo management, and practical tactical setups.', 'Nhà sáng lập kiêm Đội trưởng CLB Bóng chuyền DVA với hơn 5 năm thi đấu và 3+ năm điều hành đội hình, tổ chức giải đấu. Tập trung phát triển kỹ năng thực chiến, kiểm soát nhịp độ trận đấu và chiến thuật xoay cầu 5-1.'],
  ['DVA Volleyball Club Founder & Captain', 'Nhà sáng lập & Đội trưởng CLB Bóng chuyền DVA'],
  ['Club Tournament Organizer & Team Lead', 'Trưởng BTC Giải đấu & Điều phối chuyên môn CLB'],
  ['Youth Academy Coach & RGSV Varsity Captain', 'HLV Đội Trẻ & Đội Trưởng Tuyển Trường RGSV'],
  ['3+ Years Competitive Play · RGSV Varsity Volleyball Captain', '3+ năm thi đấu · Đội trưởng Tuyển Bóng chuyền RGSV'],
  ['Youth Skill Development, Setting Fundamentals & Bilingual Coaching', 'Phát triển kỹ thuật trẻ, Chuyền hai căn bản & Huấn luyện song ngữ Anh – Việt'],
  ['Current High School student and Varsity Volleyball Team Captain at Reigate Grammar School Vietnam (RGSV). Bringing over 3 years of competitive experience, he specializes in mentoring international student-athletes with fluent bilingual communication and foundational technical mechanics.', 'Đội trưởng đội tuyển bóng chuyền trường Quốc tế Reigate Grammar School Vietnam (RGSV) với hơn 3 năm kinh nghiệm thi đấu. Chuyên hướng dẫn học viên trẻ & học sinh quốc tế với khả năng giao tiếp song ngữ Anh – Việt lưu loát và kỹ thuật căn bản chuẩn xác.'],
  ['RGSV High School Varsity Volleyball Captain', 'Đội trưởng Tuyển Bóng chuyền Trung học RGSV'],
  ['International Student Athletic Mentor', 'Cố vấn huấn luyện VĐV học sinh quốc tế'],
  ['Professional Setter & Tactical Playmaker', 'Chuyền Hai Chuyên Nghiệp & Điều Phối Chiến Thuật'],
  ['4 Years Competitive Career · Hanoi Volleyball Team Setter', '4 năm thi đấu chuyên nghiệp · Chuyền hai Đội tuyển Bóng chuyền Hà Nội'],
  ['Offensive Tempo Distribution, Setting Mechanics & 5-1 Systems', 'Phân phối nhịp tấn công, Kỹ thuật chuyền hai & Chiến thuật 5-1'],
  ['Professional setter for the Hanoi Volleyball Team with 4 years of elite competitive experience. Having competed in the National Youth Volleyball Championship, he leverages his 190 cm reach to deliver precise tempo distribution and sharp tactical offense.', 'Chuyền hai chuyên nghiệp thuộc Đội tuyển Bóng chuyền Hà Nội với 4 năm thi đấu đỉnh cao và từng chinh chiến tại Giải Bóng chuyền Trẻ Quốc gia. Sở hữu chiều cao 190 cm cùng tư duy phân phối bóng tốc độ, sắc bén.'],
  ['Hanoi Volleyball Club Professional Athlete', 'VĐV Chuyên nghiệp CLB Bóng chuyền Hà Nội'],
  ['National Youth Volleyball Championship Competitor', 'VĐV Giải Vô địch Bóng chuyền Trẻ Quốc gia'],
  ['Middle Blocker Specialist & Technical Coach', 'HLV Kỹ Thuật & Chuyên Gia Phụ Công (MB)'],
  ['Former Thai Nguyen Youth Volleyball Athlete · 4+ Years Coaching', 'Cựu VĐV Tuyển Trẻ Thái Nguyên · 4+ năm huấn luyện kỹ thuật'],
  ['Middle Blocking Systems, Quick-A Transitions & Net Defense', 'Hệ thống chắn bóng giữa, Đánh nhanh lao ngắn & Phòng thủ trên lưới'],
  ['Former athlete of the Thai Nguyen Youth Volleyball Team specializing as a Middle Blocker. With solid competition roots and dedicated coaching experience, she focuses on reading setter cues, lateral footwork speed, and high-efficiency quick-hit executions.', 'Cựu vận động viên Tuyển trẻ Bóng chuyền Thái Nguyên chuyên trách vị trí Phụ công. Giàu kinh nghiệm thi đấu và kèm cặp kỹ thuật, tập trung vào khả năng đọc chuyền hai, bộ chân di chuyển chắn bóng ngang và phối hợp đánh nhanh hiệu quả.'],
  ['Former Thai Nguyen Youth Volleyball Athlete', 'Cựu VĐV Tuyển Bóng chuyền Trẻ Thái Nguyên'],
  ['National Youth Tournament Competitor', 'VĐV Thi đấu Giải Bóng chuyền Trẻ Quốc gia'],
  ['Middle Blocker Specialist & Tactical Coach', 'HLV Chiến Thuật & Chuyên Gia Phụ Công (MB)'],
  ['7 Years Competitive Career · Former Youth Middle Blocker', '7 năm thi đấu chuyên sâu · Cựu Phụ công Tuyển Trẻ'],
  ['1st-Tempo Quick Attacks, Read-Blocking Footwork & Net Penetration', 'Tấn công nhanh nhịp 1, Bộ chân đọc chắn & Kỹ thuật tay chắn trên lưới'],
  ['Former competitive middle blocker with extensive experience in regional and national youth tournaments. She leverages her strong court awareness and lateral footwork to execute high-efficiency quick attacks and disciplined front-row blocking systems.', 'Cựu phụ công giàu kinh nghiệm chinh chiến tại các giải trẻ khu vực và toàn quốc. Sở hữu tư duy quan sát sân nhạy bén cùng bộ chân di chuyển ngang linh hoạt để triển khai các pha đánh nhanh hiệu suất cao và hệ thống chắn bóng kỷ luật.'],
  ['Provincial Youth Volleyball Athlete', 'VĐV Tuyển Bóng chuyền Trẻ Cấp Tỉnh'],
  ['A student-athlete from a Sports Training School with 3 years of competitive experience in semi-professional volleyball. Specializing as a Setter, he combines foundational athletic discipline with agile court vision and consistent ball distribution to drive effective team offenses.', 'Vận động viên xuất thân từ Trường Năng khiếu Thể dục Thể thao với 3 năm kinh nghiệm thi đấu bóng chuyền bán chuyên. Chuyên trách vị trí Chuyền hai, kết hợp nền tảng kỷ luật thể thao bài bản cùng nhãn quan chiến thuật linh hoạt để phân phối bóng ổn định, hiệu quả cho toàn đội.'],
];

const RAW_SHORTHAND_NORMALIZERS: ReadonlyArray<readonly [string, string, string]> = [
  ['players wanting dedicated matchplay at their preferred', 'Players wanting dedicated matchplay at their preferred position', 'Người chơi muốn đấu tập xuyên suốt tại đúng vị trí sở trường mong muốn'],
  ['players wanting fixed position play and real-time', 'Players wanting fixed-position matchplay with real-time captain guidance', 'Người chơi muốn cố định vị trí và được Đội trưởng hướng dẫn chiến thuật trực tiếp trên sân'],
  ['+ 1 pocari sweat', 'Complimentary 1 bottle of Pocari Sweat', 'Tặng kèm 01 chai nước điện giải Pocari Sweat'],
  ['setter - libero', 'Setter & Libero Specialist', 'Chuyên môn Chuyền Hai (Setter) & Libero'],
  ['3 năm kinh nghiệm', '3 Years Competitive Experience', '3 năm kinh nghiệm thi đấu'],
  ['setter', 'Setting Distribution & Tempo Control (Setter)', 'Kỹ thuật Chuyền hai & Điều phối nhịp tấn công'],
  ['vice captain', 'DVA Club Vice Captain', 'Đội phó CLB Bóng chuyền DVA'],
];

const EN_TO_VI = new Map<string, string>();
const VI_TO_EN = new Map<string, string>();
for (const [en, vi] of PHRASE_PAIRS) {
  EN_TO_VI.set(en.toLowerCase(), vi);
  VI_TO_EN.set(vi.toLowerCase(), en);
}
for (const [rawLow, en, vi] of RAW_SHORTHAND_NORMALIZERS) {
  EN_TO_VI.set(rawLow, vi);
  VI_TO_EN.set(rawLow, en);
  EN_TO_VI.set(en.toLowerCase(), vi);
  VI_TO_EN.set(vi.toLowerCase(), en);
}

export function translateKnownText(raw: string | undefined | null, lang: TrainingLang): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  const key = clean.toLowerCase();
  if (lang === 'vi') {
    if (EN_TO_VI.has(key)) return EN_TO_VI.get(key)!;
    const m = clean.match(/^1-on-1 Private Masterclass with Coach\s+(.+)$/i);
    return m ? `Kèm Riêng 1-1 Chuyên Sâu Cùng HLV ${m[1]}` : clean;
  }
  if (VI_TO_EN.has(key)) return VI_TO_EN.get(key)!;
  const m = clean.match(/^Kèm Riêng 1-1 Chuyên Sâu Cùng HLV\s+(.+)$/i);
  return m ? `1-on-1 Private Masterclass with Coach ${m[1]}` : clean;
}

export function localizeCourseForDisplay(course: TrainingCourse, lang: TrainingLang): TrainingCourse {
  return {
    ...course,
    title: translateKnownText(course.title, lang),
    level: localizeCourseLevelBadge(course.level, lang),
    tag: course.tag ? translateKnownText(course.tag, lang) : course.tag,
    targetAudience: translateKnownText(course.targetAudience, lang),
    description: translateKnownText(course.description, lang),
    schedule: localizeScheduleText(course.schedule, lang),
    duration: localizeDurationText(course.duration, lang),
    priceUnit: getLocalizedPriceUnitLabel(course, lang),
    coachTitle: translateKnownText(course.coachTitle, lang),
    coaches: course.coaches?.map((c) => ({ ...c, role: translateKnownText(c.role, lang) })),
    benefits: (course.benefits || []).map((line) => line.split('\n').map((p) => translateKnownText(p, lang)).join('\n')),
  };
}

export function localizeCoachForDisplay(coach: CoachProfile, lang: TrainingLang): CoachProfile {
  const h = String(coach.height || '').trim();
  return {
    ...coach,
    height: /^\d{2,3}$/.test(h) ? `${h} cm` : h,
    role: translateKnownText(coach.role, lang),
    experience: translateKnownText(coach.experience, lang),
    specialty: translateKnownText(coach.specialty, lang),
    bio: translateKnownText(coach.bio, lang),
    certifications: (coach.certifications || []).map((c) => translateKnownText(c, lang)),
  };
}
