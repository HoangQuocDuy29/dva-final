import crypto from 'crypto';
import { Resend } from 'resend';
import dotenv from 'dotenv';
import {
  buildTournamentAlertEmail,
  buildTournamentCheckInVietQrMemo,
  formatTournamentScheduleDisplay,
  type TournamentMailTemplate,
} from '../../src/shared/tournaments';
import {
  buildTryoutInvitationEmailHtml,
  buildTryoutResultEmailHtml,
  getTryoutDayInfo,
} from '../../src/shared/tryoutEmail';
import { getPackageSpecificFields, isScrimmagePackageType, resolveTrainingPackageType, type TrainingPackageDetails } from '../../src/shared/trainingPackages';

dotenv.config();

// ============================================================================
// CẤU HÌNH RESEND EMAIL CLIENT (OFFICIAL DOMAIN: dva-volleyball-hanoi.com)
// ============================================================================
export const resend = new Resend(process.env.RESEND_API_KEY);

export const DEFAULT_SENDER_EMAIL = 'DVA Volleyball <contact@dva-volleyball-hanoi.com>';
export const DEFAULT_ADMIN_EMAIL = 'quocduyhoang42@gmail.com';

export function getResendApiKey(): string {
  return (process.env.RESEND_API_KEY || '').trim();
}

export function getSenderEmail(): string {
  const envFrom = (process.env.EMAIL_FROM || '').trim();
  if (envFrom) {
    if (!envFrom.includes('<') && envFrom.includes('@')) {
      return `DVA Volleyball <${envFrom}>`;
    }
    return envFrom;
  }
  return DEFAULT_SENDER_EMAIL;
}

export function getAdminEmail(): string {
  return (
    process.env.ADMIN_NOTIFY_EMAIL ||
    process.env.ADMIN_NOTIFICATION_EMAIL ||
    DEFAULT_ADMIN_EMAIL
  ).trim();
}

export function getResendClient(): Resend {
  return new Resend(getResendApiKey());
}

export const SENDER_EMAIL = getSenderEmail();
export const ADMIN_EMAIL = getAdminEmail();
export const ADMIN_ALERT_EMAIL = ADMIN_EMAIL;

// ============================================================================
// HÌNH ẢNH & THÔNG TIN HỖ TRỢ SÂN (155 TRƯỜNG CHINH, HÀ NỘI)
// ============================================================================
export const DEFAULT_COURT_GUIDE_IMAGE =
  'https://res.cloudinary.com/dsezvx7xf/image/upload/v1792751386/dcf3e900-0bc9-4d37-9bce-045b3f7df0f3.png';

export const COURT_GATE_IMAGE =
  'https://res.cloudinary.com/dsezvx7xf/image/upload/v1793177550/4855e108-747c-4517-8f29-eb130796805b.png';

export const COURT_DEFAULT_ADDRESS = '155 Trường Chinh, Thanh Xuân, Hà Nội';
export const COURT_DEFAULT_MAPS_URL = 'https://maps.app.goo.gl/hkqofjzojcUoE39M7';

// ============================================================================
// THÔNG TIN TÀI KHOẢN THỤ HƯỞNG & VIETQR CHUẨN (MBBANK - HOANG QUOC DUY)
// ============================================================================
export const VIETQR_BANK_ID = 'MB'; // MBBank (Ngân hàng Quân Đội)
export const VIETQR_ACCOUNT_NO = '0002090671521';
export const VIETQR_ACCOUNT_NAME = 'HOANG QUOC DUY';

export const EMAIL_CUSTOM_CONFIG = {
  defaultGuideImageUrl: process.env.COURT_GUIDE_IMAGE_URL || DEFAULT_COURT_GUIDE_IMAGE,
  gateImageUrl: COURT_GATE_IMAGE,
  courtGuideImages: {
    'court-btl': DEFAULT_COURT_GUIDE_IMAGE,
    'court-thecong': DEFAULT_COURT_GUIDE_IMAGE,
    'court-mydinh': DEFAULT_COURT_GUIDE_IMAGE,
  } as Record<string, string>,
  courtMapsUrls: {
    'court-btl': COURT_DEFAULT_MAPS_URL,
    'court-thecong': COURT_DEFAULT_MAPS_URL,
    'court-mydinh': COURT_DEFAULT_MAPS_URL,
  } as Record<string, string>,
  introMessageVi:
    'Cảm ơn bạn đã lựa chọn DVA Volleyball Club! Đơn đặt sân của bạn đã được ghi nhận trên hệ thống. Dưới đây là thông tin chi tiết về ca sân và hướng dẫn check-in nhận sân:',
  introMessageEn:
    'Thank you for choosing DVA Volleyball Club! Your court booking has been recorded on our system. Below are your booking details and check-in instructions:',
  wishMessageVi:
    'Chúc bạn và đồng đội có những pha bóng đẹp mắt, tràn đầy năng lượng và một buổi thi đấu bùng nổ tại DVA Volleyball Club! 🏐🔥',
  wishMessageEn:
    'Wishing you and your team energetic, high-flying spikes and a fantastic match at DVA Volleyball Club! 🏐🔥',
};

// ============================================================================
// DATA INTERFACES
// ============================================================================
export interface BookingEmailPayload {
  id?: string;
  bookingCode: string;
  courtId?: string;
  courtName?: string;
  subCourt?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  bookingDate?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  timeSlot?: string;
  totalHours?: number;
  totalPrice: number;
  paymentStatus?: string | null;
  transferContent?: string | null;
  vietqrUrl?: string | null;
  notes?: string | null;
}

export interface CourtEmailPayload {
  id?: string;
  name: string;
  address?: string | null;
  floorType?: string | null;
  imageUrl?: string | null;
}

export interface TrainingEmailPayload {
  orderCode?: string;
  code?: string;
  packageName: string;
  fullName: string;
  email: string;
  phone: string;
  level?: string;
  preferredTime?: string | null;
  targetSkill?: string | null;
  position?: string | null;
  notes?: string | null;
  amount: number | string;
  transferContent?: string;
  packageDetails?: TrainingPackageDetails | null;
}

export interface MemberEmailPayload {
  id?: string;
  passId?: string;
  fullName: string;
  dob?: string;
  gender?: string | null;
  position: string;
  level: string;
  desiredJerseyNumber?: number | string;
  height: number | string;
  weight: number | string;
  spikeReach: number | string;
  blockReach: number | string;
  gmail?: string;
  email?: string;
  zalo: string;
  instagram?: string;
  rotationKnowledge?: string;
  hometownCountry?: string;
  experience?: string;
  preferredDays?: string;
  entryFee?: number;
  transferContent?: string;
  vietqrUrl?: string;
}

export interface GuestSessionEmailPayload {
  guestEmail: string;
  fullName: string;
  phone: string;
  height?: number | string;
  weight?: number | string;
  position: 'OH' | 'MB' | 'OP' | 'S' | 'L' | string;
  positionPrivilege: 'FIXED' | 'RANDOM' | string;
  level: string; // Senior, Junior, Youth, All Levels...
  sessionDate: string; // YYYY-MM-DD hoặc DD/MM/YYYY
  sessionTime: string; // VD: "19:30 - 21:30"
  courtAddress?: string; // Mặc định 155 Trường Chinh
  amount: number; // Mức phí giữ chỗ (VND)
  transferContent?: string; // Cú pháp chuyển khoản đã tạo & lưu DB
  notes?: string;
  alreadyPaid?: boolean;
}

export interface AdminNotificationDetail {
  label: string;
  value: string | number | null | undefined;
}

export interface AdminNotificationPayload {
  type: 'BOOK_COURT' | 'TRAINING' | 'MEMBER' | string;
  title?: string;
  code?: string;
  customerName?: string;
  phone: string;
  email?: string | null;
  amount?: number | string | null;
  transferContent?: string | null;
  details?: string | AdminNotificationDetail[] | null;
  // Compatibility fields
  moduleName?: string;
  bookingCode?: string;
  fullName?: string;
  notes?: string | null;
  sheetsUrl?: string;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================
export function calculateCheckInTime(timeSlotOrStart?: string, fallbackStartTime?: string): string {
  let start = fallbackStartTime || '';
  if (!start && timeSlotOrStart) {
    const parts = timeSlotOrStart.split(/[-–—]/);
    if (parts.length > 0) start = parts[0].trim();
  }
  const match = (start || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '15 phút trước giờ nhận sân / 15 mins prior';

  let h = parseInt(match[1], 10);
  let m = parseInt(match[2], 10);
  m -= 15;
  if (m < 0) {
    m += 60;
    h -= 1;
    if (h < 0) h = 23;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function extractStartAndEndTime(
  timeSlot?: string,
  rawStart?: string,
  rawEnd?: string
): { startTime: string; endTime: string } {
  let startTime = (rawStart || '').trim();
  let endTime = (rawEnd || '').trim();
  if ((!startTime || !endTime) && timeSlot) {
    const parts = timeSlot.split(/[-–—]/);
    if (parts.length === 2) {
      if (!startTime) startTime = parts[0].trim();
      if (!endTime) endTime = parts[1].trim();
    }
  }
  return { startTime: startTime || '17:30', endTime: endTime || '19:00' };
}

export function removeVietnameseTones(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function formatBookingDateDDMM(rawDate?: string): string {
  const str = (rawDate || '').trim();
  if (!str) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  // YYYY-MM-DD hoặc YYYY/MM/DD
  const ymdMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const d = ymdMatch[3].padStart(2, '0');
    const m = ymdMatch[2].padStart(2, '0');
    return `${d}${m}`;
  }
  // DD-MM-YYYY hoặc DD/MM/YYYY
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    return `${d}${m}`;
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const d = String(parsed.getDate()).padStart(2, '0');
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${d}${m}`;
  }
  const digits = str.replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(-4);
  return '2910';
}

export function formatBookingCourtTag(
  courtName?: string,
  subCourt?: string | null,
  courtId?: string
): string {
  const combined = `${courtId || ''} ${courtName || ''}`.toUpperCase();
  const sub = removeVietnameseTones(subCourt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let subTag = '';
  if (sub.includes('B')) subTag = 'B';
  else if (sub.includes('A')) subTag = 'A';

  if (combined.includes('BTL') || combined.includes('THONG TIN')) {
    return subTag ? `BTL${subTag}` : 'BTLA';
  }
  if (combined.includes('THE CONG') || combined.includes('THECONG')) {
    return subTag ? `TC${subTag}` : 'TC';
  }
  if (combined.includes('MY DINH') || combined.includes('MYDINH')) {
    return subTag ? `MD${subTag}` : 'MD';
  }
  if (subTag) return `155TC${subTag}`;
  return '155TC';
}

export function formatBookingTimeTag(timeSlot?: string, rawStart?: string, rawEnd?: string): string {
  const { startTime, endTime } = extractStartAndEndTime(timeSlot, rawStart, rawEnd);
  const toCompactTime = (t: string): string => {
    const digits = t.replace(/\D/g, '');
    if (digits.length === 4) return digits;
    if (t.includes(':')) {
      const [h, m] = t.split(':');
      return `${(h || '00').padStart(2, '0')}${(m || '00').padEnd(2, '0').slice(0, 2)}`;
    }
    return digits.padEnd(4, '0').slice(0, 4);
  };
  return `${toCompactTime(startTime)} ${toCompactTime(endTime)}`;
}

export function generateBookingTransferDescription(
  booking: {
    customerName?: string;
    bookingDate?: string;
    date?: string;
    subCourt?: string | null;
    courtName?: string;
    courtId?: string;
    startTime?: string;
    endTime?: string;
    timeSlot?: string;
    bookingCode?: string;
    transferContent?: string | null;
  },
  court?: { id?: string; name?: string } | null
): string {
  const rawName = booking.customerName || 'KHACH';
  const cleanName =
    removeVietnameseTones(rawName)
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase() || 'KHACH';

  const dateStr = formatBookingDateDDMM(booking.bookingDate || booking.date);
  const courtTag = formatBookingCourtTag(
    court?.name || booking.courtName,
    booking.subCourt,
    court?.id || booking.courtId
  );
  const timeTag = formatBookingTimeTag(booking.timeSlot, booking.startTime, booking.endTime);

  return `DVA ${cleanName} ${dateStr} ${courtTag} ${timeTag}`.trim();
}

export function generateGuestSessionTransferDescription(
  fullName: string,
  sessionDate: string,
  sessionTime: string,
  position: string
): string {
  const rawName = fullName || 'KHACH';
  const cleanName =
    removeVietnameseTones(rawName)
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 5) || 'KHACH';

  const ddmm = formatBookingDateDDMM(sessionDate);
  const { startTime } = extractStartAndEndTime(sessionTime);
  const shortTime = startTime.replace(/\D/g, '').padEnd(4, '0').slice(0, 4) || '1930';
  const pos = (position || 'OH').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'OH';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();

  return `SCRIM ${cleanName} ${ddmm} ${shortTime} ${pos} ${suffix}`.trim();
}

export function generateTournamentTransferContent(teamShortOrName: string): string {
  const cleanTeam =
    removeVietnameseTones(teamShortOrName || 'TEAM')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 6) || 'TEAM';
  const suffix = crypto.randomInt(1000, 9999);
  return `DVA CUP ${cleanTeam} ${suffix}`.trim();
}

export function buildBookingVietQrUrl(
  amount: number,
  transferContent: string,
  accountName = VIETQR_ACCOUNT_NAME,
  accountNo = VIETQR_ACCOUNT_NO,
  bankId = VIETQR_BANK_ID
): string {
  return `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png?amount=${Number(amount) || 0}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accountName)}`;
}

/**
 * Chuẩn hóa nội dung chuyển khoản & URL VietQR cho Club Entry (Phí gia nhập CLB).
 * Mẫu: `register_<ten_nguoi_dki>_clubentry_<sdt>` (<= 50 ký tự ASCII chuẩn Napas/VietQR, không cắt mất SĐT).
 */
export function buildMemberClubEntryVietQr(
  fullName: string,
  phone: string,
  amount = 100000
): { transferContent: string; vietqrUrl: string; amount: number } {
  const cleanPhone = (phone || '').replace(/\D/g, '').slice(-12);
  const prefix = 'register_';
  const infix = '_clubentry_';
  const maxNameLen = Math.max(6, 50 - prefix.length - infix.length - cleanPhone.length);
  const rawSlug = removeVietnameseTones(fullName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const trimmedName = (rawSlug.slice(0, maxNameLen).replace(/_+$/g, '') || 'member');
  const transferContent = cleanPhone
    ? `${prefix}${trimmedName}${infix}${cleanPhone}`
    : `${prefix}${trimmedName}_clubentry`;
  const resolvedAmount = Number.isFinite(Number(amount)) && Number(amount) >= 0 ? Math.trunc(Number(amount)) : 100000;
  const vietqrUrl = buildBookingVietQrUrl(resolvedAmount, transferContent);
  return { transferContent, vietqrUrl, amount: resolvedAmount };
}

export function formatMemberPosition(pos: string): string {
  const p = (pos || '').toUpperCase().trim();
  const map: Record<string, string> = {
    OH: 'Outside Hitter (Chủ công - OH)',
    OP: 'Opposite (Đối chuyền - OP)',
    OPP: 'Opposite (Đối chuyền - OPP)',
    MB: 'Middle Blocker (Phụ công - MB)',
    S: 'Setter (Chuyền hai - S)',
    SETTER: 'Setter (Chuyền hai - S)',
    L: 'Libero (Chuyên gia phòng thủ - L)',
    LIBERO: 'Libero (Chuyên gia phòng thủ - L)',
  };
  return map[p] || pos;
}

export function formatMemberLevel(lvl: string): string {
  const l = (lvl || '').toUpperCase().trim();
  if (l === 'SENIOR') return 'Senior (Đội 1 / Advanced 3+ năm)';
  if (l === 'JUNIOR') return 'Junior (Bán chuyên / Intermediate)';
  if (l === 'YOUTH') return 'Youth (Tuyến trẻ / Development)';
  return lvl;
}

export function formatMemberTactics(tactic?: string): string {
  if (!tactic) return 'Hệ thống cơ bản / Basic system';
  const t = tactic.trim().toUpperCase();
  if (t === '5-1') return 'Chiến thuật 5-1 / 5-1 System';
  if (t === '6-2') return 'Chiến thuật 6-2 / 6-2 System';
  if (t === '4-2') return 'Chiến thuật 4-2 / 4-2 System';
  if (t === 'ADVANCED') return 'Thành thạo 5-1 & 6-2 / Advanced 5-1 & 6-2';
  if (t === 'BASIC') return 'Cơ bản / Basic system';
  return tactic;
}

export function getMailSender(): { name: string; email: string; from: string } {
  return {
    name: 'DVA Volleyball Club',
    email: SENDER_EMAIL,
    from: SENDER_EMAIL,
  };
}

export function getAdminNotificationEmail(): string {
  return ADMIN_EMAIL;
}

export function getSpreadsheetUrl(): string {
  if (process.env.GOOGLE_SHEETS_URL) return process.env.GOOGLE_SHEETS_URL;
  const sheetId =
    process.env.SPREADSHEET_ID ||
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID ||
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';
  return `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
}

function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const recentAdminAlerts = new Map<string, number>();

function isRecentDuplicateAlert(key: string, cooldownMs = 5000): boolean {
  const now = Date.now();
  const lastTime = recentAdminAlerts.get(key);
  if (lastTime && now - lastTime < cooldownMs) {
    return true;
  }
  recentAdminAlerts.set(key, now);
  if (recentAdminAlerts.size > 300) {
    for (const [k, time] of recentAdminAlerts.entries()) {
      if (now - time > 60_000) {
        recentAdminAlerts.delete(k);
      }
    }
  }
  return false;
}

// ============================================================================
// HTML GENERATOR 1: ĐẶT SÂN (COURT BOOKING CONFIRMATION) - SONG NGỮ ANH - VIỆT
// ============================================================================
export function getBookingConfirmationHtml(data: {
  booking_code: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  court_name: string;
  court_address: string;
  booking_date: string;
  time_slot: string;
  start_time: string;
  end_time: string;
  check_in_time: string;
  total_hours: number;
  total_price: number;
  formatted_price: string;
  payment_status: string;
  transfer_content?: string;
  vietqr_url?: string;
  guide_image_url: string;
  gate_image_url?: string;
  maps_url: string;
  notes: string;
}): string {
  const hotline = process.env.HOTLINE || '0768 299 329';
  const gateImg =
    data.gate_image_url && (data.gate_image_url.startsWith('http://') || data.gate_image_url.startsWith('https://'))
      ? data.gate_image_url.trim()
      : COURT_GATE_IMAGE;
  const rawGuide = data.guide_image_url;
  const guideImg =
    rawGuide && (rawGuide.startsWith('http://') || rawGuide.startsWith('https://'))
      ? rawGuide.trim()
      : DEFAULT_COURT_GUIDE_IMAGE;
  const mapsLink = data.maps_url || COURT_DEFAULT_MAPS_URL;
  const addressText = data.court_address || COURT_DEFAULT_ADDRESS;

  const cleanTransfer = (data.transfer_content || `DVA ${data.booking_code}`).trim();
  const vietQrUrl =
    data.vietqr_url ||
    buildBookingVietQrUrl(Number(data.total_price) || 0, cleanTransfer);

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Xác nhận đặt sân / Court Booking Confirmation - ${escapeHtml(data.booking_code)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          
          <!-- Header Banner (Gradient Cam - Đỏ Thể Thao DVA) -->
          <tr>
            <td style="background:linear-gradient(135deg, #ea580c 0%, #dc2626 50%, #9a3412 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#ffedd5;margin-bottom:6px;">
                DVA VOLLEYBALL CLUB
              </div>
              <h1 style="margin:0;font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                XÁC NHẬN ĐẶT SÂN
              </h1>
              <div style="font-size:13px;font-weight:700;color:#ffedd5;margin-top:4px;letter-spacing:0.5px;">
                COURT BOOKING CONFIRMATION
              </div>
              <div style="margin-top:12px;">
                <span style="display:inline-block;background:rgba(0,0,0,0.35);padding:6px 16px;border-radius:20px;border:1px solid rgba(255,255,255,0.25);font-family:monospace;font-size:13px;color:#ffedd5;font-weight:700;">
                  MÃ ĐƠN / CODE: ${escapeHtml(data.booking_code)}
                </span>
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f8fafc;">
                Xin chào / Dear <strong>${escapeHtml(data.customer_name)}</strong>,
              </p>
              <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                ${escapeHtml(EMAIL_CUSTOM_CONFIG.introMessageVi)}
              </p>
              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#94a3b8;font-style:italic;">
                ${escapeHtml(EMAIL_CUSTOM_CONFIG.introMessageEn)}
              </p>

              <!-- Thông tin chi tiết ca sân (Song ngữ) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:18px;margin-bottom:24px;">
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Mã đơn đặt sân<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Booking Code</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#38bdf8;text-align:right;font-family:monospace;">
                    ${escapeHtml(data.booking_code)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Họ và tên khách<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Customer Name</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:600;color:#f8fafc;text-align:right;">
                    ${escapeHtml(data.customer_name)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Số điện thoại<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Phone Number</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(data.customer_phone || 'N/A')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Email<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Email Address</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(data.customer_email || 'N/A')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Sân thi đấu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Court Name</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:700;color:#f97316;text-align:right;">
                    ${escapeHtml(data.court_name)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Địa chỉ sân<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Court Address</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(addressText)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Ngày thi đấu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Date</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                    ${escapeHtml(data.booking_date)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Khung giờ thuê sân<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Time Slot</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#38bdf8;text-align:right;font-family:monospace;">
                    ${escapeHtml(data.time_slot)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Giờ check-in đề xuất<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Recommended Check-in</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f97316;text-align:right;font-family:monospace;">
                    ${escapeHtml(data.check_in_time)} <span style="font-size:11px;color:#fed7aa;font-weight:normal;">(15 mins prior / trước 15p)</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Ghi chú / Add-on<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Notes &amp; Add-ons</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#cbd5e1;text-align:right;">
                    ${escapeHtml(data.notes || 'None / Không có')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0 4px;font-size:13px;color:#94a3b8;">
                    Tổng thanh toán<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Total Amount</span>
                  </td>
                  <td style="padding:12px 0 4px;font-size:16px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                    ${escapeHtml(data.formatted_price)} <span style="font-size:12px;color:#94a3b8;font-weight:600;">(${escapeHtml(data.payment_status)})</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0 4px;font-size:13px;color:#94a3b8;">
                    Nội dung chuyển khoản<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Transfer Content</span>
                  </td>
                  <td style="padding:9px 0 4px;font-size:13px;font-family:monospace;font-weight:700;color:#facc15;text-align:right;">
                    ${escapeHtml(cleanTransfer)}
                  </td>
                </tr>
              </table>

              <!-- Callout nhắc nhở giờ vào sân (Song ngữ) -->
              <div style="background-color:rgba(249,115,22,0.1);border-left:4px solid #f97316;border-radius:10px;padding:14px 18px;margin-bottom:24px;">
                <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#fed7aa;line-height:1.5;">
                  ⏰ Vui lòng có mặt lúc <span style="color:#f97316;text-decoration:underline;">${escapeHtml(data.check_in_time)}</span> để hoàn tất thủ tục nhận sân và khởi động.
                </p>
                <p style="margin:0 0 8px;font-size:12.5px;color:#ffedd5;line-height:1.5;font-style:italic;">
                  Please arrive at <span style="color:#f97316;font-weight:700;">${escapeHtml(data.check_in_time)}</span> (15 minutes prior) for warm-up and court check-in.
                </p>
                <p style="margin:0;font-size:13px;color:#cbd5e1;line-height:1.5;">
                  • Giờ nhận sân chính thức / Official Start: <strong>${escapeHtml(data.start_time)}</strong> — Giờ kết thúc / End: <strong>${escapeHtml(data.end_time)}</strong>.
                </p>
              </div>

              <!-- DÒNG GHI CHÚ QUAN TRỌNG VỀ THANH TOÁN (NOTICE BOX SONG NGỮ BẮT BUỘC) -->
              <div style="background-color:rgba(239,68,68,0.12);border-left:4px solid #ef4444;border-radius:12px;padding:16px 20px;margin-bottom:24px;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#fca5a5;margin-bottom:8px;">
                  ⚠️ LƯU Ý THANH TOÁN QUAN TRỌNG / IMPORTANT PAYMENT NOTICE
                </div>
                <p style="margin:0 0 10px;font-size:13.5px;line-height:1.6;color:#fecaca;">
                  <strong>VI:</strong> Nếu bạn chưa chuyển khoản thành công, vui lòng mở ứng dụng ngân hàng quét mã VietQR bên dưới hoặc liên hệ ngay hotline/Zalo/WhatsApp: <a href="tel:0768299329" style="color:#ffffff;font-weight:800;text-decoration:none;">0768 299 329</a>. Lịch đặt sân chỉ được tính là hợp lệ và giữ chỗ chính thức khi bạn đã thực sự chuyển khoản thành công và được Quốc Duy xác nhận.
                </p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#e2e8f0;font-style:italic;">
                  <strong>EN:</strong> If you have not completed the bank transfer, please scan the VietQR code below or immediately contact Hotline/Zalo/WhatsApp: <a href="tel:+84768299329" style="color:#ffffff;font-weight:700;text-decoration:none;">+84 768 299 329</a>. Your booking is only officially secured once the payment has been completed and verified by Quoc Duy.
                </p>
              </div>

              <!-- KHỐI MÃ VIETQR THANH TOÁN TỰ ĐỘNG (QR PAYMENT BOX) -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;text-align:center;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#f97316;margin-bottom:4px;">
                  💳 MÃ VIETQR THANH TOÁN TIỀN SÂN TỰ ĐỘNG
                </div>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:14px;font-style:italic;">
                  AUTOMATED VIETQR COURT PAYMENT
                </div>

                <!-- Dòng nhắc nhở thân thiện (Song ngữ) -->
                <div style="margin:0 auto 16px auto;padding:12px 16px;background:rgba(249,115,22,0.1);border-radius:10px;border-left:3px solid #f97316;text-align:left;max-width:520px;">
                  <p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#ffedd5;">
                    💬 <strong>VI:</strong> Quét mã QR bằng ứng dụng ngân hàng để được điền sẵn số tiền và nội dung chuyển khoản tự động chính xác nhất.
                  </p>
                  <p style="margin:0;font-size:12px;line-height:1.5;color:#cbd5e1;font-style:italic;">
                    💬 <strong>EN:</strong> Scan the QR code using any banking app to automatically fill in the exact amount and transfer reference.
                  </p>
                </div>

                <!-- Ảnh VietQR -->
                <div style="margin:12px auto;display:inline-block;">
                  <img src="${escapeHtml(vietQrUrl)}" alt="Mã VietQR thanh toán tiền sân" style="max-width:100%;width:240px;height:auto;border-radius:12px;display:block;margin:0 auto;border:1px solid #334155;box-shadow:0 4px 14px rgba(0,0,0,0.4);" />
                </div>
                <p style="margin:6px 0 16px 0;font-size:12px;color:#94a3b8;line-height:1.4;">
                  (Mở app ngân hàng bất kỳ để quét mã VietQR tự động điền số tiền và nội dung)<br />
                  <span style="font-size:11px;font-style:italic;">Open any banking app to scan VietQR with auto-filled amount and reference</span>
                </p>

                <!-- Bảng chi tiết chuyển khoản rõ ràng bên dưới ảnh QR -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:14px 16px;margin:0 auto;max-width:520px;text-align:left;">
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Ngân hàng thụ hưởng / Bank
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                      MBBank (Ngân hàng Quân Đội)
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Số tài khoản / Account Number
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:800;color:#38bdf8;text-align:right;font-family:monospace;">
                      0002090671521
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Chủ tài khoản / Account Name
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                      HOANG QUOC DUY
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Số tiền / Amount
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                      ${escapeHtml(data.formatted_price)}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0 2px 0;font-size:12.5px;color:#94a3b8;">
                      Nội dung chuyển khoản / Transfer Content
                    </td>
                    <td style="padding:8px 0 2px 0;text-align:right;">
                      <strong style="color: #facc15;font-family:monospace;font-size:13px;background:rgba(250,204,21,0.15);padding:3px 8px;border-radius:6px;display:inline-block;">
                        ${escapeHtml(cleanTransfer)}
                      </strong>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- MỤC CHỈ ĐƯỜNG & HƯỚNG DẪN VÀO SÂN (ĐẦY ĐỦ 2 KHỐI ẢNH + GOOGLE MAPS BUTTON) -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;">
                <h3 style="margin:0 0 4px;font-size:15px;font-weight:800;color:#f8fafc;letter-spacing:0.5px;">
                  📍 HƯỚNG DẪN ĐƯỜNG ĐI &amp; LỐI VÀO SÂN THI ĐẤU
                </h3>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:12px;font-style:italic;">
                  VENUE LOCATION &amp; ENTRANCE GUIDE
                </div>
                
                <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                  🏢 <strong>Địa chỉ sân / Venue Address:</strong> <span style="color:#fb923c;font-weight:700;">${escapeHtml(addressText)}</span>
                </p>
                
                <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#94a3b8;">
                  Nhấn vào nút bên dưới để mở Google Maps dẫn đường trực tiếp đến cổng sân bóng:<br />
                  <span style="font-size:12px;font-style:italic;">Click the button below to open directions on Google Maps:</span>
                </p>

                <!-- Nút bấm chỉ đường trực quan Google Maps -->
                <div style="text-align:center;margin:16px 0 20px 0;">
                  <a href="${escapeHtml(mapsLink)}" target="_blank" style="display:inline-block;background:linear-gradient(135deg, #ea580c 0%, #f97316 100%);color:#ffffff;font-weight:800;font-size:14px;padding:13px 28px;border-radius:8px;text-decoration:none;box-shadow:0 4px 14px rgba(249,115,22,0.4);">
                    🗺️ Mở Chỉ Đường Trên Google Maps / Open in Google Maps
                  </a>
                </div>

                <!-- Khối ảnh 1: Cổng vào sân 155 Trường Chinh -->
                <div style="margin:16px 0;background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px;text-align:center;">
                  <a href="${escapeHtml(gateImg)}" target="_blank" style="text-decoration:none;display:block;">
                    <img src="${escapeHtml(gateImg)}" alt="Cổng vào sân 155 Trường Chinh" style="max-width:100%;height:auto;display:block;margin:0 auto;border-radius:8px;border:0;" />
                  </a>
                  <p style="font-size:12.5px;color:#cbd5e1;margin-top:10px;margin-bottom:2px;font-weight:600;">
                    🚪 Hình ảnh cổng vào địa điểm thi đấu: 155 Trường Chinh, Thanh Xuân, Hà Nội
                  </p>
                  <p style="font-size:11.5px;color:#94a3b8;margin:0;font-style:italic;">
                    Main Entrance Gate: 155 Truong Chinh, Thanh Xuan, Hanoi
                  </p>
                </div>

                <!-- Khối ảnh 2: Sơ đồ chi tiết lối vào sân -->
                <div style="margin:16px 0;background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px;text-align:center;">
                  <a href="${escapeHtml(guideImg)}" target="_blank" style="text-decoration:none;display:block;">
                    <img src="${escapeHtml(guideImg)}" alt="Sơ đồ lối vào sân bóng" style="max-width:100%;height:auto;display:block;margin:0 auto;border-radius:8px;border:0;" />
                  </a>
                  <p style="font-size:12.5px;color:#cbd5e1;margin-top:10px;margin-bottom:2px;font-weight:600;">
                    🗺️ Sơ đồ chi tiết lối di chuyển từ cổng vào thẳng sân bóng
                  </p>
                  <p style="font-size:11.5px;color:#94a3b8;margin:0;font-style:italic;">
                    Detailed route diagram from the main gate to the volleyball court
                  </p>
                </div>

                <p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:#cbd5e1;">
                  📞 <strong>Hotline hỗ trợ nhận sân / Support:</strong> <a href="tel:${escapeHtml(hotline.replace(/\s+/g, ''))}" style="color:#f97316;font-weight:700;text-decoration:none;">${escapeHtml(hotline)}</a> (Quốc Duy)
                </p>
              </div>

              <!-- Lời chúc (Song ngữ) -->
              <div style="margin:24px 0 0;padding:14px;background:#0b0f19;border-radius:12px;text-align:center;border:1px dashed #334155;">
                <p style="margin:0 0 6px;font-size:13.5px;line-height:1.6;color:#cbd5e1;font-weight:600;">
                  ${escapeHtml(EMAIL_CUSTOM_CONFIG.wishMessageVi)}
                </p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#94a3b8;font-style:italic;">
                  ${escapeHtml(EMAIL_CUSTOM_CONFIG.wishMessageEn)}
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#090d16;padding:20px 32px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
              © ${new Date().getFullYear()} DVA Volleyball Club · 155 Trường Chinh, Thanh Xuân, Hà Nội<br />
              Hotline / Zalo: ${escapeHtml(hotline)} · Instagram: @_nathan.hq_
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// ============================================================================
// HTML GENERATOR 2: ĐĂNG KÝ GÓI TẬP (TRAINING & SCRIMMAGE) - SONG NGỮ ANH - VIỆT
// ============================================================================
export function getTrainingRegistrationHtml(payload: {
  order_code: string;
  package_name: string;
  full_name: string;
  phone: string;
  email: string;
  level: string;
  preferred_time: string;
  target_skill: string;
  amount: number;
  formatted_amount: string;
  transfer_content: string;
  vietqr_url?: string;
  notes: string;
  packageDetails?: TrainingPackageDetails | null;
}): string {
  const hotline = process.env.HOTLINE || '0768 299 329';
  const gateImg = COURT_GATE_IMAGE;
  const mapsLink = COURT_DEFAULT_MAPS_URL;
  const addressText = COURT_DEFAULT_ADDRESS;
  const pkgType = payload.packageDetails?.packageType || resolveTrainingPackageType({ title: payload.package_name });
  const isScrimmage = isScrimmagePackageType(pkgType);
  const specificRowsHtml = isScrimmage && payload.packageDetails
    ? [
        ...(pkgType === 'FULL_TEAM_SCRIMMAGE' && payload.packageDetails.teamName
          ? [{ label: 'Tên Team / CLB', receiptLabel: 'Team / Club', value: `${payload.packageDetails.teamName}${payload.packageDetails.roster?.length ? ` (${payload.packageDetails.roster.length} TV)` : ''}` }]
          : []),
        ...getPackageSpecificFields(payload.packageDetails),
      ].map((f) => `<tr><td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">${escapeHtml(f.label)}<br /><span style="font-size:11px;color:#64748b;font-style:italic;">${escapeHtml(f.receiptLabel)}</span></td><td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#e0f2fe;text-align:right;font-weight:600;">${escapeHtml(f.value)}</td></tr>`).join('')
    : '';

  const cleanTransfer = (payload.transfer_content || `DVA_${payload.order_code}`).trim();
  const trainingQrUrl =
    payload.vietqr_url ||
    `https://img.vietqr.io/image/MB-0002090671521-compact2.png?amount=${Number(payload.amount) || 0}&addInfo=${encodeURIComponent(cleanTransfer)}&accountName=HOANG%20QUOC%20DUY`;

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${isScrimmage ? 'Tiếp nhận đăng ký buổi giao lưu / Scrimmage Booking' : 'Tiếp nhận đăng ký khóa tập / Training Registration'} - ${escapeHtml(payload.order_code)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          
          <!-- Header Banner (Gradient Xanh Dương Thể Thao #0284c7) -->
          <tr>
            <td style="background:linear-gradient(135deg, #0284c7 0%, #0369a1 50%, #075985 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#e0f2fe;margin-bottom:6px;">
                DVA VOLLEYBALL CLUB
              </div>
              <h1 style="margin:0;font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                ${isScrimmage ? 'TIẾP NHẬN ĐĂNG KÝ BUỔI GIAO LƯU' : 'TIẾP NHẬN ĐĂNG KÝ KHÓA TẬP'}
              </h1>
              <div style="font-size:13px;font-weight:700;color:#bae6fd;margin-top:4px;letter-spacing:0.5px;">
                ${isScrimmage ? 'SCRIMMAGE BOOKING RECEIVED' : 'TRAINING ENROLLMENT &amp; SCRIMMAGE'}
              </div>
              <div style="margin-top:12px;">
                <span style="display:inline-block;background:rgba(0,0,0,0.35);padding:6px 16px;border-radius:20px;border:1px solid rgba(255,255,255,0.25);font-family:monospace;font-size:13px;color:#e0f2fe;font-weight:700;">
                  MÃ ĐĂNG KÝ / CODE: ${escapeHtml(payload.order_code)}
                </span>
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f8fafc;">
                Xin chào / Dear <strong>${escapeHtml(payload.full_name)}</strong>,
              </p>
              <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                ${isScrimmage
                  ? 'Cảm ơn bạn đã đăng ký tham gia buổi giao lưu bóng chuyền cùng <strong style="color:#38bdf8;">DVA Volleyball Club</strong>! Chúng tôi đã ghi nhận thông tin đặt suất chơi của bạn thành công.'
                  : 'Chào mừng bạn đến với chương trình đào tạo của <strong style="color:#38bdf8;">DVA Volleyball Club</strong>! Chúng tôi đã ghi nhận thông tin đăng ký khóa tập của bạn thành công.'}
              </p>
              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#94a3b8;font-style:italic;">
                ${isScrimmage
                  ? 'Thank you for registering for a volleyball scrimmage session with <strong style="color:#38bdf8;">DVA Volleyball Club</strong>! We have successfully recorded your session booking.'
                  : 'Welcome to <strong style="color:#38bdf8;">DVA Volleyball Club</strong> training program! We have successfully received your training/scrimmage registration.'}
              </p>

              <!-- Thông tin chi tiết gói tập (Song ngữ) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:18px;margin-bottom:24px;">
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Mã đơn đăng ký<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Order Code</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#38bdf8;text-align:right;font-family:monospace;">
                    ${escapeHtml(payload.order_code)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    ${isScrimmage ? 'Gói giao lưu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Scrimmage Package</span>' : 'Gói tập / Khóa học<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Training Package</span>'}
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:700;color:#38bdf8;text-align:right;">
                    ${escapeHtml(payload.package_name)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    ${isScrimmage ? 'Họ tên người chơi<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Player Name</span>' : 'Họ tên học viên<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Trainee Name</span>'}
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:600;color:#f8fafc;text-align:right;">
                    ${escapeHtml(payload.full_name)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Số điện thoại<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Phone Number</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(payload.phone)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Email<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Email Address</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(payload.email || 'N/A')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Cấp độ / Đội<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Skill Level</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#e0f2fe;text-align:right;font-weight:600;">
                    ${escapeHtml(payload.level)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    ${isScrimmage ? 'Lịch thi đấu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Session Schedule</span>' : 'Khung giờ tập<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Training Schedule</span>'}
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#38bdf8;text-align:right;font-weight:600;">
                    ${escapeHtml(payload.preferred_time || 'Linh hoạt theo lịch CLB / Flexible per Club schedule')}
                  </td>
                </tr>
                ${specificRowsHtml || `<tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Mục tiêu / Vị trí<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Target Skill &amp; Position</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#cbd5e1;text-align:right;">
                    ${escapeHtml(payload.target_skill || 'Linh hoạt / Flexible')}
                  </td>
                </tr>`}
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Ghi chú<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Notes</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#cbd5e1;text-align:right;">
                    ${escapeHtml(payload.notes || 'None / Không có')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Nội dung chuyển khoản<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Transfer Note</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-family:monospace;font-weight:700;color:#facc15;text-align:right;">
                    ${escapeHtml(payload.transfer_content || 'N/A')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0 4px;font-size:13px;color:#94a3b8;">
                    ${isScrimmage ? 'Phí giao lưu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Session Fee</span>' : 'Mức học phí<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Training Fee</span>'}
                  </td>
                  <td style="padding:12px 0 4px;font-size:16px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                    ${escapeHtml(payload.formatted_amount)}
                  </td>
                </tr>
              </table>

              <!-- KHỐI MÃ VIETQR THANH TOÁN TỰ ĐỘNG (QR PAYMENT BOX) -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;text-align:center;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#38bdf8;margin-bottom:4px;">
                  ${isScrimmage ? '💳 MÃ VIETQR THANH TOÁN PHÍ GIAO LƯU TỰ ĐỘNG' : '💳 MÃ VIETQR THANH TOÁN HỌC PHÍ TỰ ĐỘNG'}
                </div>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:14px;font-style:italic;">
                  ${isScrimmage ? 'AUTOMATED VIETQR SESSION FEE PAYMENT' : 'AUTOMATED VIETQR TUITION PAYMENT'}
                </div>

                <!-- Dòng nhắc nhở thân thiện (Song ngữ) -->
                <div style="margin:0 auto 16px auto;padding:12px 16px;background:rgba(2,132,199,0.1);border-radius:10px;border-left:3px solid #38bdf8;text-align:left;max-width:520px;">
                  <p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#e0f2fe;">
                    💬 <strong>VI:</strong> Nếu bạn chưa kịp thanh toán trên website, bạn có thể mở ứng dụng ngân hàng và quét mã QR phía dưới để hoàn tất ${isScrimmage ? 'phí giao lưu' : 'học phí'} bất kỳ lúc nào.
                  </p>
                  <p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;font-style:italic;">
                    💬 <strong>EN:</strong> If you haven&#39;t completed the payment on the website, you can scan the QR code below using your banking app to finalize your ${isScrimmage ? 'session fee' : 'tuition'} anytime.
                  </p>
                </div>

                <!-- Ảnh VietQR -->
                <div style="margin:12px auto;display:inline-block;">
                  <img src="${escapeHtml(trainingQrUrl)}" alt="${isScrimmage ? 'Mã VietQR thanh toán phí giao lưu' : 'Mã VietQR thanh toán học phí'}" style="max-width:100%;width:240px;height:auto;border-radius:12px;display:block;margin:0 auto;border:1px solid #334155;box-shadow:0 4px 14px rgba(0,0,0,0.4);" />
                </div>
                <p style="margin:6px 0 16px 0;font-size:12px;color:#94a3b8;line-height:1.4;">
                  (Mở app ngân hàng bất kỳ để quét mã VietQR tự động điền số tiền và nội dung)<br />
                  <span style="font-size:11px;font-style:italic;">Open any banking app to scan VietQR with auto-filled amount and reference</span>
                </p>

                <!-- Bảng chi tiết chuyển khoản bên dưới ảnh -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:14px 16px;margin:0 auto;max-width:520px;text-align:left;">
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Ngân hàng / Bank
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                      MBBank (Ngân hàng Quân Đội)
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Số tài khoản / Account Number
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:800;color:#38bdf8;text-align:right;font-family:monospace;">
                      0002090671521
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Chủ tài khoản / Account Name
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                      HOANG QUOC DUY
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      ${isScrimmage ? 'Phí giao lưu / Session Fee' : 'Số tiền học phí / Tuition Fee'}
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                      ${escapeHtml(payload.formatted_amount)}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0 2px 0;font-size:12.5px;color:#94a3b8;">
                      Cú pháp chuyển khoản / Transfer Content
                    </td>
                    <td style="padding:8px 0 2px 0;text-align:right;">
                      <strong style="color:#facc15;font-family:monospace;font-size:13px;background:rgba(250,204,21,0.15);padding:3px 8px;border-radius:6px;display:inline-block;">
                        ${escapeHtml(payload.transfer_content)}
                      </strong>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- THÔNG BÁO LIÊN HỆ & KÊNH HỖ TRỢ TRỰC TIẾP (NOTICE BOX SONG NGỮ BẮT BUỘC) -->
              <div style="background-color:rgba(14,165,233,0.12);border-left:4px solid #0284c7;border-radius:12px;padding:16px 20px;margin-bottom:24px;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#7dd3fc;margin-bottom:10px;">
                  ℹ️ THÔNG BÁO XẾP LỊCH &amp; HỖ TRỢ TRỰC TIẾP / DIRECT SUPPORT
                </div>
                
                <div style="font-size:13.5px;line-height:1.6;color:#e0f2fe;margin-bottom:12px;">
                  <p style="margin:0 0 6px;">
                    <strong>VI:</strong> ${isScrimmage ? 'Ban tổ chức sẽ kiểm tra danh sách sân và gửi email xác nhận kèm hướng dẫn chi tiết đến sân cho bạn trước giờ bóng lăn. Nếu cần hỗ trợ gấp, bạn có thể chủ động liên hệ trực tiếp với Quốc Duy qua:' : 'Chúng tôi sẽ sớm liên hệ lại với bạn để xếp lịch tập. Nếu cần hỗ trợ gấp hoặc tư vấn thêm, bạn có thể chủ động liên hệ trực tiếp với Quốc Duy qua:'}
                  </p>
                  <ul style="margin:0;padding-left:20px;line-height:1.7;">
                    <li>Instagram: <a href="https://instagram.com/_nathan.hq_" target="_blank" style="color:#38bdf8;font-weight:700;text-decoration:none;">@_nathan.hq_</a></li>
                    <li>WhatsApp: <a href="https://wa.me/84768299329" target="_blank" style="color:#38bdf8;font-weight:700;text-decoration:none;">+84 768 299 329</a></li>
                    <li>Zalo / Hotline: <a href="tel:0768299329" style="color:#38bdf8;font-weight:700;text-decoration:none;">0768 299 329</a></li>
                  </ul>
                </div>

                <div style="font-size:12.5px;line-height:1.6;color:#cbd5e1;font-style:italic;">
                  <p style="margin:0 0 6px;">
                    <strong>EN:</strong> ${isScrimmage ? 'Our organizers will review the court roster and send you a confirmation email with detailed venue directions before the session. If you need urgent assistance, feel free to reach out directly to Quoc Duy via:' : 'We will contact you shortly to schedule your session. If you need urgent assistance, feel free to reach out directly to Quoc Duy via:'}
                  </p>
                  <ul style="margin:0;padding-left:20px;line-height:1.7;">
                    <li>Instagram: <a href="https://instagram.com/_nathan.hq_" target="_blank" style="color:#38bdf8;font-weight:700;text-decoration:none;">@_nathan.hq_</a></li>
                    <li>WhatsApp: <a href="https://wa.me/84768299329" target="_blank" style="color:#38bdf8;font-weight:700;text-decoration:none;">+84 768 299 329</a></li>
                    <li>Zalo / Hotline: <a href="tel:0768299329" style="color:#38bdf8;font-weight:700;text-decoration:none;">0768 299 329</a></li>
                  </ul>
                </div>
              </div>

              <!-- HƯỚNG DẪN ĐẾN SÂN TẬP (VENUE GUIDE BỔ SUNG: ĐỊA CHỈ, GOOGLE MAPS & ẢNH CỔNG) -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;">
                <h3 style="margin:0 0 4px;font-size:15px;font-weight:800;color:#f8fafc;letter-spacing:0.5px;">
                  ${isScrimmage ? '📍 ĐỊA ĐIỂM SÂN THI ĐẤU &amp; HƯỚNG DẪN ĐẾN SÂN' : '📍 ĐỊA ĐIỂM SÂN TẬP &amp; HƯỚNG DẪN ĐẾN SÂN'}
                </h3>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:12px;font-style:italic;">
                  ${isScrimmage ? 'SESSION VENUE &amp; LOCATION GUIDE' : 'TRAINING VENUE &amp; LOCATION GUIDE'}
                </div>
                
                <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                  🏢 <strong>${isScrimmage ? 'Địa chỉ sân thi đấu / Session Venue:' : 'Địa chỉ sân tập / Training Venue:'}</strong> <span style="color:#38bdf8;font-weight:700;">${escapeHtml(addressText)}</span>
                </p>

                <!-- Nút chỉ đường Google Maps -->
                <div style="text-align:center;margin:16px 0 18px 0;">
                  <a href="${escapeHtml(mapsLink)}" target="_blank" style="display:inline-block;background:linear-gradient(135deg, #0284c7 0%, #0369a1 100%);color:#ffffff;font-weight:800;font-size:14px;padding:13px 28px;border-radius:8px;text-decoration:none;box-shadow:0 4px 14px rgba(2,132,199,0.4);">
                    🗺️ Mở Chỉ Đường Trên Google Maps / Open in Google Maps
                  </a>
                </div>

                <!-- Ảnh cổng vào sân tập -->
                <div style="margin:16px 0;background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px;text-align:center;">
                  <a href="${escapeHtml(gateImg)}" target="_blank" style="text-decoration:none;display:block;">
                    <img src="${escapeHtml(gateImg)}" alt="Cổng vào sân 155 Trường Chinh" style="max-width:100%;height:auto;display:block;margin:0 auto;border-radius:8px;border:0;" />
                  </a>
                  <p style="font-size:12.5px;color:#cbd5e1;margin-top:10px;margin-bottom:2px;font-weight:600;">
                    🚪 Hình ảnh cổng vào CLB: 155 Trường Chinh, Thanh Xuân, Hà Nội
                  </p>
                  <p style="font-size:11.5px;color:#94a3b8;margin:0;font-style:italic;">
                    Main Entrance Gate: 155 Truong Chinh, Thanh Xuan, Hanoi
                  </p>
                </div>
              </div>

              <!-- Lưu ý khi đi tập (Song ngữ) -->
              <div style="background-color:rgba(2,132,199,0.1);border-left:4px solid #0284c7;border-radius:10px;padding:14px 18px;margin-bottom:24px;">
                <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#e0f2fe;line-height:1.5;">
                  ${isScrimmage ? 'ℹ️ Lưu ý dành cho người chơi khi tham gia buổi giao lưu / Important Notes:' : 'ℹ️ Lưu ý dành cho học viên khi tham gia buổi tập / Important Notes:'}
                </p>
                <p style="margin:0 0 4px;font-size:13px;color:#cbd5e1;line-height:1.5;">
                  • Vui lòng có mặt trước giờ ${isScrimmage ? 'bóng lăn' : 'tập'} <strong>10–15 phút</strong> để khởi động kĩ càng.
                </p>
                <p style="margin:0 0 8px;font-size:12.5px;color:#94a3b8;line-height:1.5;font-style:italic;">
                  Please arrive <strong>10–15 minutes early</strong> for proper warm-up.
                </p>
                <p style="margin:0 0 4px;font-size:13px;color:#cbd5e1;line-height:1.5;">
                  • Mang theo giày bóng chuyền chuyên dụng, trang phục ${isScrimmage ? 'thi đấu' : 'tập'} thoải mái và bình nước cá nhân.
                </p>
                <p style="margin:0;font-size:12.5px;color:#94a3b8;line-height:1.5;font-style:italic;">
                  Bring specialized volleyball shoes, comfortable ${isScrimmage ? 'matchplay' : 'training'} apparel, and a personal water bottle.
                </p>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#94a3b8;text-align:center;">
                📞 ${isScrimmage ? 'Hotline / Zalo hỗ trợ buổi giao lưu' : 'Hotline / Zalo tư vấn lớp tập'} / Support: <a href="tel:${escapeHtml(hotline.replace(/\s+/g, ''))}" style="color:#38bdf8;font-weight:700;text-decoration:none;">${escapeHtml(hotline)}</a> (Quốc Duy)
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#090d16;padding:20px 32px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
              © ${new Date().getFullYear()} DVA Volleyball Club · 155 Trường Chinh, Thanh Xuân, Hà Nội<br />
              Hotline / Zalo: ${escapeHtml(hotline)} · Instagram: @_nathan.hq_
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// ============================================================================
// HTML GENERATOR 3: ĐĂNG KÝ THÀNH VIÊN MỚI (NEW MEMBER APPLICATION) - SONG NGỮ
// ============================================================================
export function getMemberRegistrationHtml(member: {
  pass_id: string;
  full_name: string;
  dob: string;
  gender?: string | null;
  position: string;
  formatted_position: string;
  level: string;
  jersey_number: string | number;
  height: string | number;
  weight: string | number;
  spike_reach: string | number;
  block_reach: string | number;
  zalo: string;
  email: string;
  instagram: string;
  rotation_knowledge: string;
  hometown_country: string;
  experience?: string;
  preferred_days?: string;
  transfer_content: string;
  vietqr_url: string;
}): string {
  const hotline = process.env.HOTLINE || '0768 299 329';
  const jerseyDisplay =
    member.jersey_number !== undefined && member.jersey_number !== null && member.jersey_number !== ''
      ? `#${member.jersey_number}`
      : 'Tự do / Any';
  const weightDisplay =
    Number(member.weight) > 0
      ? `${escapeHtml(member.weight)} kg`
      : 'Đo tại buổi Try-Out / At Try-Out';
  const reachDisplay =
    Number(member.spike_reach) > 0 && Number(member.block_reach) > 0
      ? `Đập ${escapeHtml(member.spike_reach)} cm | Chắn ${escapeHtml(member.block_reach)} cm`
      : 'Đo tại buổi Try-Out / Measured at Try-Out';
  const genderKey = String(member.gender || '').trim().toUpperCase();
  const genderDisplay =
    genderKey === 'MALE' ? 'Nam / Male' : genderKey === 'FEMALE' ? 'Nữ / Female' : '';

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tiếp nhận hồ sơ thành viên mới / New Member Application - ${escapeHtml(member.pass_id)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          
          <!-- Header Banner (Gradient Xanh Lá Thể Thao #16a34a) -->
          <tr>
            <td style="background:linear-gradient(135deg, #16a34a 0%, #15803d 50%, #166534 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#dcfce7;margin-bottom:6px;">
                DVA VOLLEYBALL CLUB
              </div>
              <h1 style="margin:0;font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                TIẾP NHẬN HỒ SƠ THÀNH VIÊN MỚI
              </h1>
              <div style="font-size:13px;font-weight:700;color:#bbf7d0;margin-top:4px;letter-spacing:0.5px;">
                NEW MEMBER APPLICATION
              </div>
              <div style="margin-top:12px;">
                <span style="display:inline-block;background:rgba(0,0,0,0.35);padding:6px 16px;border-radius:20px;border:1px solid rgba(255,255,255,0.25);font-family:monospace;font-size:13px;color:#dcfce7;font-weight:700;">
                  MÃ HỘI VIÊN / MEMBER PASS ID: ${escapeHtml(member.pass_id)}
                </span>
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f8fafc;">
                Xin chào / Dear <strong>${escapeHtml(member.full_name)}</strong>,
              </p>
              <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                Chào mừng bạn đến với cộng đồng <strong style="color:#4ade80;">DVA Volleyball Club</strong>! Ban chuyên môn đã tiếp nhận hồ sơ đăng ký thành viên mới của bạn.
              </p>
              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#94a3b8;font-style:italic;">
                Welcome to <strong style="color:#4ade80;">DVA Volleyball Club</strong> community! We have successfully received your new member registration application.
              </p>

              <!-- Thông tin hồ sơ thành viên (Song ngữ) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:18px;margin-bottom:24px;">
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Mã hội viên<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Member Pass ID</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#4ade80;text-align:right;font-family:monospace;">
                    ${escapeHtml(member.pass_id)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Họ và tên<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Full Name</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:600;color:#f8fafc;text-align:right;">
                    ${escapeHtml(member.full_name)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Ngày sinh<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Date of Birth</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(member.dob || 'N/A')}
                  </td>
                </tr>
                ${
                  genderDisplay
                    ? `<tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Giới tính<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Gender</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:600;color:${genderKey === 'FEMALE' ? '#f9a8d4' : '#7dd3fc'};text-align:right;">
                    ${escapeHtml(genderDisplay)}
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Vị trí thi đấu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Playing Position</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#4ade80;text-align:right;">
                    ${escapeHtml(member.formatted_position)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Số áo mong muốn<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Desired Jersey Number</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#facc15;text-align:right;font-family:monospace;">
                    ${escapeHtml(jerseyDisplay)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Cấp độ đăng ký<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Skill Level</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#dcfce7;text-align:right;font-weight:600;">
                    ${escapeHtml(member.level)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Chiều cao / Cân nặng<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Height / Weight</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(member.height)} cm / ${weightDisplay}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Tầm bật đập / chắn<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Spike / Block Reach</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${reachDisplay}
                  </td>
                </tr>
                ${
                  member.experience
                    ? `<tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Kinh nghiệm chơi bóng<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Volleyball Experience</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#fbbf24;text-align:right;">
                    ${escapeHtml(member.experience)}
                  </td>
                </tr>`
                    : ''
                }
                ${
                  member.preferred_days
                    ? `<tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Khung ngày mong muốn<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Preferred Try-Out Days</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#38bdf8;text-align:right;">
                    ${escapeHtml(member.preferred_days)}
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Chiến thuật 5-1<br /><span style="font-size:11px;color:#64748b;font-style:italic;">5-1 System Knowledge</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#cbd5e1;text-align:right;">
                    ${escapeHtml(member.rotation_knowledge)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Quê quán / Quốc gia<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Nationality / Country</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(member.hometown_country || 'Việt Nam')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Số điện thoại / Zalo<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Phone / Zalo</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#38bdf8;text-align:right;">
                    ${escapeHtml(member.zalo)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Email<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Email Address</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(member.email || 'N/A')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0 4px;font-size:13px;color:#94a3b8;">
                    Instagram<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Instagram Handle</span>
                  </td>
                  <td style="padding:9px 0 4px;font-size:13px;color:#cbd5e1;text-align:right;">
                    ${escapeHtml(member.instagram || 'None')}
                  </td>
                </tr>
              </table>

              <!-- DÒNG LƯU Ý ĐỐI VỚI THÀNH VIÊN CŨ (PHÂN LOẠI CHUYỂN KHOẢN - SONG NGỮ BẮT BUỘC - ĐẶT NGAY TRÊN KHỐI PHÍ/QR) -->
              <div style="background-color:rgba(234,179,8,0.12);border-left:4px solid #eab308;border-radius:12px;padding:16px 20px;margin-bottom:20px;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#fde047;margin-bottom:8px;">
                  📌 LƯU Ý PHÂN LOẠI HỘI VIÊN / NOTICE FOR EXISTING MEMBERS
                </div>
                <p style="margin:0 0 10px;font-size:13.5px;line-height:1.6;color:#fef08a;">
                  <strong>VI:</strong> 📌 <strong>Lưu ý:</strong> Nếu bạn là thành viên cũ điền form theo yêu cầu của Quốc Duy (Nathan) để cập nhật thông tin hồ sơ lên website, bạn <strong>KHÔNG CẦN</strong> chuyển khoản theo nội dung bên dưới. Nếu bạn là thành viên mới đăng ký gia nhập, sau khi chuyển khoản thành công bạn sẽ được thêm vào cộng đồng DVA.
                </p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#e2e8f0;font-style:italic;">
                  <strong>EN:</strong> 📌 <strong>Notice:</strong> If you are an existing member filling out this form at Quoc Duy's (Nathan) request to update your profile on the website, you <strong>DO NOT</strong> need to transfer the entry fee below. If you are a new applicant, you will be invited into the DVA Community once the payment is completed.
                </p>
              </div>

              <!-- Khối Lệ Phí & Quét Mã VietQR 100k -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;text-align:center;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#4ade80;margin-bottom:6px;">
                  💳 THÔNG TIN LỆ PHÍ GIA NHẬP CLB
                </div>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:12px;font-style:italic;">
                  CLUB ENTRY FEE &amp; VIETQR PAYMENT
                </div>
                
                <p style="margin:0 0 8px;font-size:14px;color:#cbd5e1;">
                  Lệ phí gia nhập / Entry Fee: <strong style="color:#4ade80;font-size:16px;">100.000 VNĐ / 100,000 VND</strong>
                </p>
                <p style="margin:0 0 14px;font-size:13px;color:#94a3b8;">
                  Cú pháp chuyển khoản / Transfer Note:<br />
                  <span style="font-family:monospace;font-weight:bold;color:#facc15;background:rgba(250,204,21,0.15);padding:4px 10px;border-radius:6px;display:inline-block;margin-top:4px;">${escapeHtml(member.transfer_content)}</span>
                </p>

                <!-- Ảnh VietQR -->
                <div style="margin:16px auto;display:inline-block;">
                  <img src="${escapeHtml(member.vietqr_url)}" alt="Mã VietQR nộp lệ phí 100k" style="max-width:100%;width:220px;height:auto;border-radius:12px;display:block;margin:0 auto;border:1px solid #334155;" />
                </div>
                <p style="margin:8px 0 0;font-size:12px;color:#94a3b8;line-height:1.5;">
                  (Mở app ngân hàng bất kỳ để quét mã VietQR tự động điền số tiền và nội dung)<br />
                  <span style="font-size:11px;font-style:italic;">Open any banking app to scan VietQR with auto-filled amount and reference</span>
                </p>
              </div>

              <!-- HAI DÒNG GHI CHÚ QUAN TRỌNG VỀ ẢNH THẺ & QUYỀN LỢI HỘI VIÊN (SONG NGỮ BẮT BUỘC) -->
              <div style="background-color:rgba(16,185,129,0.12);border-left:4px solid #10b981;border-radius:12px;padding:16px 20px;margin-bottom:24px;text-align:left;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#86efac;margin-bottom:10px;">
                  📸 GỬI ẢNH CHÂN DUNG &amp; QUYỀN LỢI HỘI VIÊN / PHOTO SUBMISSION &amp; BENEFITS
                </div>
                
                <div style="font-size:13px;line-height:1.6;color:#dcfce7;margin-bottom:12px;">
                  <p style="margin:0 0 6px;"><strong>VI:</strong></p>
                  <ul style="margin:0;padding-left:20px;line-height:1.6;">
                    <li style="margin-bottom:6px;">
                      Khi bạn đóng xong lệ phí, hãy gửi ảnh chân dung (ảnh nửa người/toàn thân rõ mặt) của bạn cho Quốc Duy qua một trong các kênh liên hệ (Zalo/WhatsApp: <a href="tel:0768299329" style="color:#4ade80;font-weight:700;text-decoration:none;">0768 299 329</a>, Instagram: <a href="https://instagram.com/_nathan.hq_" target="_blank" style="color:#4ade80;font-weight:700;text-decoration:none;">@_nathan.hq_</a>) để được cập nhật hồ sơ vào đội sớm nhất.
                    </li>
                    <li>
                      ⚠️ <em>Lưu ý: Đây chỉ là phí gia nhập CLB một lần duy nhất. Sau khi gia nhập CLB, bạn có quyền tự do lựa chọn các buổi chơi/tập trong tương lai, đi buổi nào đóng phí sân buổi đó.</em>
                    </li>
                  </ul>
                </div>

                <div style="font-size:12.5px;line-height:1.6;color:#cbd5e1;font-style:italic;">
                  <p style="margin:0 0 6px;"><strong>EN:</strong></p>
                  <ul style="margin:0;padding-left:20px;line-height:1.6;">
                    <li style="margin-bottom:6px;">
                      After completing the entry fee, please send your portrait photo (headshot/action photo) to Quoc Duy via Zalo/WhatsApp (<a href="tel:+84768299329" style="color:#4ade80;font-weight:700;text-decoration:none;">+84 768 299 329</a>) or Instagram (<a href="https://instagram.com/_nathan.hq_" target="_blank" style="color:#4ade80;font-weight:700;text-decoration:none;">@_nathan.hq_</a>) to get your player profile published on our squad roster promptly.
                    </li>
                    <li>
                      ⚠️ <em>Please note: This is a one-time club entry fee. As a member, you have the flexibility to sign up for future games/sessions and only pay per-session court fees.</em>
                    </li>
                  </ul>
                </div>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#94a3b8;text-align:center;">
                📞 Hotline / Zalo tuyển sinh CLB / Support: <a href="tel:${escapeHtml(hotline.replace(/\s+/g, ''))}" style="color:#4ade80;font-weight:700;text-decoration:none;">${escapeHtml(hotline)}</a> (Quốc Duy)
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#090d16;padding:20px 32px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
              © ${new Date().getFullYear()} DVA Volleyball Club · 155 Trường Chinh, Thanh Xuân, Hà Nội<br />
              Hotline / Zalo: ${escapeHtml(hotline)} · Instagram: @_nathan.hq_
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// ============================================================================
// 1. LUỒNG GỬI EMAIL ĐẶT SÂN (COURT BOOKING)
// ============================================================================
export async function sendBookingConfirmationEmail(
  booking: BookingEmailPayload,
  court?: CourtEmailPayload | null
): Promise<boolean> {
  try {
    if (!booking?.customerEmail) {
      console.warn('[Resend Mailer] Bỏ qua gửi email vì đơn đặt sân không có customerEmail.');
      return false;
    }

    if (!getResendApiKey()) {
      console.warn(
        '[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Vui lòng thêm RESEND_API_KEY vào .env hoặc biến môi trường Render.'
      );
      return false;
    }

    const client = getResendClient();
    const sender = getSenderEmail();
    const admin = getAdminEmail();

    const baseCourtName = court?.name || booking.courtName || 'Sân bóng chuyền DVA';
    const courtDisplayName = booking.subCourt ? `${baseCourtName} - ${booking.subCourt}` : baseCourtName;
    const courtAddress = court?.address || COURT_DEFAULT_ADDRESS;

    const bookingDate = booking.bookingDate || booking.date || '';
    const { startTime, endTime } = extractStartAndEndTime(
      booking.timeSlot,
      booking.startTime,
      booking.endTime
    );
    const resolvedTimeSlot = booking.timeSlot || `${startTime} - ${endTime}`;
    const checkInTime = calculateCheckInTime(resolvedTimeSlot, startTime);
    const totalHours = booking.totalHours || 1.5;

    const formattedTotalPrice = new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(Number(booking.totalPrice) || 0);

    // Chuẩn hóa Cú pháp chuyển khoản VietQR: DVA [TênKhôngDấu] [Ngày] [Sân/SânCon] [KhungGiờ]
    const transferContent = generateBookingTransferDescription(
      {
        ...booking,
        bookingDate,
        startTime,
        endTime,
        timeSlot: resolvedTimeSlot,
      },
      court
    );

    // Tạo URL mã VietQR tự động qua Quicklink API của VietQR
    const vietQrUrl =
      booking.vietqrUrl ||
      buildBookingVietQrUrl(Number(booking.totalPrice) || 0, transferContent);

    // Sơ đồ lối di chuyển từ cổng vào sân thi đấu (155 Trường Chinh)
    // Luôn ưu tiên dùng DEFAULT_COURT_GUIDE_IMAGE tuyệt đối trên Cloudinary.
    // Nếu court?.imageUrl trong database là đường dẫn tương đối (ví dụ '/courts/btl.png')
    // thì không dùng để tránh làm hỏng hiển thị thẻ img trong email client.
    const guideImageUrl =
      court?.imageUrl && (court.imageUrl.startsWith('http://') || court.imageUrl.startsWith('https://'))
        ? court.imageUrl.trim()
        : DEFAULT_COURT_GUIDE_IMAGE;

    const customerHtml = getBookingConfirmationHtml({
      booking_code: booking.bookingCode,
      customer_name: booking.customerName,
      customer_email: booking.customerEmail,
      customer_phone: booking.customerPhone || '',
      court_name: courtDisplayName,
      court_address: courtAddress,
      booking_date: bookingDate,
      time_slot: resolvedTimeSlot,
      start_time: startTime,
      end_time: endTime,
      check_in_time: checkInTime,
      total_hours: totalHours,
      total_price: Number(booking.totalPrice) || 0,
      formatted_price: formattedTotalPrice,
      payment_status: booking.paymentStatus || 'PENDING',
      transfer_content: transferContent,
      vietqr_url: vietQrUrl,
      guide_image_url: guideImageUrl,
      gate_image_url: COURT_GATE_IMAGE,
      maps_url: COURT_DEFAULT_MAPS_URL,
      notes: booking.notes || 'Không có',
    });

    let customerMailSent = false;
    try {
      const { data, error } = await client.emails.send({
        from: sender,
        to: booking.customerEmail.trim(),
        subject: `[DVA Volleyball] Xác nhận đặt sân / Court Booking Confirmation - ${booking.bookingCode}`,
        html: customerHtml,
        replyTo: admin,
      });

      if (error) {
        console.warn(
          `[Resend Mailer Warning] Không thể gửi email đặt sân cho ${booking.customerEmail}:`,
          error.message
        );
      } else {
        console.log(
          `[Resend Mailer] ✅ Đã gửi email xác nhận đặt sân tới ${booking.customerEmail} (ID: ${data?.id})`
        );
        customerMailSent = true;
      }
    } catch (sendErr: any) {
      console.warn(
        `[Resend Mailer Warning] Lỗi ngoại lệ khi gửi email đặt sân cho ${booking.customerEmail}:`,
        sendErr?.message || sendErr
      );
    }

    return customerMailSent;
  } catch (err: any) {
    console.warn(`[Resend Mailer General Warning] Lỗi xử lý gửi email đặt sân:`, err?.message || err);
    return false;
  }
}

// ============================================================================
// 2. LUỒNG GỬI EMAIL ĐĂNG KÝ TẬP LUYỆN (TRAINING & SCRIMMAGE)
// ============================================================================
export async function sendTrainingRegistrationEmail(
  payload: TrainingEmailPayload
): Promise<boolean> {
  const recipientEmail = (payload.email || '').trim();
  const orderCode = (payload.orderCode || payload.code || `TR-${Date.now().toString().slice(-6)}`).trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!recipientEmail || !emailRegex.test(recipientEmail)) {
    console.warn('[Resend Mailer Warning] Bỏ qua gửi email vì email học viên không hợp lệ:', recipientEmail);
    return false;
  }

  if (!getResendApiKey()) {
    console.warn(
      '[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Vui lòng thêm RESEND_API_KEY vào .env hoặc biến môi trường Render.'
    );
    return false;
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();

  try {
    const formattedAmount = new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(Number(payload.amount) || 0);

    const cleanName = removeVietnameseTones(payload.fullName || '')
      .replace(/\s+/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase();
    const cleanPhone = (payload.phone || '').replace(/\D/g, '').trim();
    const fallbackTransfer = `DVA_${orderCode}_${cleanName || 'HV'}${cleanPhone ? '_' + cleanPhone : ''}`;
    const rawTransfer = (payload.transferContent || fallbackTransfer).trim();
    const cleanTransfer = removeVietnameseTones(rawTransfer)
      .replace(/[^A-Za-z0-9_\-\s]/g, '')
      .trim();

    const trainingQrUrl = `https://img.vietqr.io/image/MB-0002090671521-compact2.png?amount=${Number(payload.amount) || 0}&addInfo=${encodeURIComponent(cleanTransfer)}&accountName=HOANG%20QUOC%20DUY`;

    const pkgType = payload.packageDetails?.packageType || resolveTrainingPackageType({ title: payload.packageName });
    const isScrimmage = isScrimmagePackageType(pkgType);
    const traineeHtml = getTrainingRegistrationHtml({
      order_code: orderCode,
      package_name: payload.packageName || 'Gói tập DVA Volleyball',
      full_name: payload.fullName || (isScrimmage ? 'Người chơi' : 'Học viên'),
      phone: payload.phone || '',
      email: recipientEmail,
      level: payload.level || 'Junior',
      preferred_time: payload.preferredTime || '',
      target_skill: payload.targetSkill || payload.position || '',
      amount: Number(payload.amount) || 0,
      formatted_amount: formattedAmount,
      transfer_content: cleanTransfer,
      vietqr_url: trainingQrUrl,
      notes: payload.notes || 'Không có',
      packageDetails: payload.packageDetails,
    });

    let traineeMailSent = false;
    try {
      const { data, error } = await client.emails.send({
        from: sender,
        to: recipientEmail,
        subject: isScrimmage
          ? `[DVA Volleyball Club] Tiếp nhận đăng ký buổi giao lưu — Mã đơn ${orderCode}`
          : `[DVA Volleyball] Tiếp nhận đăng ký khóa tập / Training Registration - ${payload.packageName || 'Khóa học DVA'}`,
        html: traineeHtml,
        replyTo: admin,
      });

      if (error) {
        console.warn(
          `[Resend Mailer Warning] Không thể gửi email gói tập tới ${recipientEmail}:`,
          error.message
        );
      } else {
        console.log(
          `[Resend Mailer] ✅ Đã gửi email xác nhận đăng ký gói tập tới ${recipientEmail} (ID: ${data?.id})`
        );
        traineeMailSent = true;
      }
    } catch (sendErr: any) {
      console.warn(
        `[Resend Mailer Warning] Lỗi ngoại lệ khi gửi email gói tập tới ${recipientEmail}:`,
        sendErr?.message || sendErr
      );
    }

    return traineeMailSent;
  } catch (err: any) {
    console.warn(`[Resend Mailer General Warning] Lỗi xử lý gửi email gói tập:`, err?.message || err);
    return false;
  }
}

export async function sendTrainingCourtGuideEmail(p: {
  email: string; phone?: string; fullName: string; registrationCode: string; packageName: string; level: string;
  preferredTime: string; fee: number; courtName: string; courtAddress: string; mapsUrl: string;
  gateImageUrl?: string; entryNote?: string; customNote?: string; packageDetails?: TrainingPackageDetails | null;
}): Promise<{ id?: string; subject: string; html: string }> {
  const pkgType = p.packageDetails?.packageType || resolveTrainingPackageType({ title: p.packageName });
  const isFullTeam = pkgType === 'FULL_TEAM_SCRIMMAGE';
  const isScrimmage = isScrimmagePackageType(pkgType);
  const roster = p.packageDetails?.roster || [];
  const feeText = `${new Intl.NumberFormat('vi-VN').format(Number(p.fee) || 0)} VNĐ`;
  const contactText = [p.phone?.trim(), p.email.trim()].filter(Boolean).join(' • ');
  const subject = `[DVA Volleyball Club] Xác nhận lịch & Hướng dẫn đến sân — Mã đơn ${p.registrationCode}`;
  const gateImg = p.gateImageUrl && /^https?:\/\//i.test(p.gateImageUrl) ? p.gateImageUrl : COURT_GATE_IMAGE;
  const venueMapImg = EMAIL_CUSTOM_CONFIG.defaultGuideImageUrl || DEFAULT_COURT_GUIDE_IMAGE;
  const entryGuide = p.entryNote?.trim() || 'Đi thẳng vào cổng chính, gửi xe máy/ô tô ngay trong khuôn viên nhà thi đấu trước khi vào sân.';
  const rows: Array<[string, string, string]> = [
    ['Mã đăng ký', escapeHtml(p.registrationCode), 'font-family:monospace;font-weight:800;color:#c2410c;'],
    ['Khách hàng / Đại diện', escapeHtml(p.fullName), 'font-weight:700;color:#0f172a;'],
    ['Liên hệ', escapeHtml(contactText), 'color:#334155;'],
    ['Gói đăng ký', escapeHtml(p.packageName), 'font-weight:700;color:#0f172a;'],
    ['Cấp độ (Squad Level)', escapeHtml(p.level), 'font-weight:700;color:#ea580c;'],
    ['Lịch / Khung giờ', escapeHtml(p.preferredTime), 'font-weight:700;color:#0f172a;'],
    ['Phí buổi tập / giao lưu', feeText, 'font-family:monospace;font-weight:800;color:#047857;'],
  ];
  const infoTable = rows.map(([k, v, st], i) => `<tr><td style="padding:7px 0;color:#475569;font-size:13px;${i ? 'border-top:1px solid #e2e8f0;' : ''}">${k}</td><td style="padding:7px 0;text-align:right;font-size:13px;${st}${i ? 'border-top:1px solid #e2e8f0;' : ''}">${v}</td></tr>`).join('');
  const rosterRows = roster.map((m, i) => `<tr><td style="padding:4px 0;color:#64748b;width:26px;">${i + 1}.</td><td style="padding:4px 0;font-weight:600;color:#0f172a;">${escapeHtml(m.fullName)}</td><td style="padding:4px 0;text-align:right;color:#0369a1;font-weight:700;">${escapeHtml(m.position || 'Tự do')}</td></tr>`).join('');
  const teamHtml = isFullTeam && (p.packageDetails?.teamName || roster.length > 0)
    ? `<div style="margin-top:12px;padding:12px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;">${p.packageDetails?.teamName ? `<div style="font-size:12px;font-weight:800;color:#c2410c;margin-bottom:6px;">Tên Team: ${escapeHtml(p.packageDetails.teamName)}${roster.length ? ` (${roster.length} thành viên)` : ''}</div>` : ''}${rosterRows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:12.5px;">${rosterRows}</table>` : ''}</div>`
    : '';
  const spiritHtml = isScrimmage ? `<li style="margin-top:6px;">🤝 <strong>Tinh thần buổi giao lưu:</strong> Chia đội đánh giao lưu vui vẻ, rèn luyện sức khỏe &amp; ra mồ hôi — hoàn toàn không kèo độ / không ăn thua.</li>` : '';
  const noteHtml = p.customNote?.trim() ? `<div style="margin-top:10px;padding:10px 12px;background-color:#fef3c7;border:1px solid #fcd34d;border-radius:8px;font-size:12.5px;color:#78350f;"><strong>Ghi chú từ BTC:</strong> ${escapeHtml(p.customNote.trim())}</div>` : '';
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8" /><meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" /></head><body style="margin:0;padding:20px 10px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden;"><tr><td style="background:linear-gradient(135deg,#b91c1c 0%,#ea580c 60%,#f97316 100%);padding:24px 20px;text-align:center;"><div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#ffedd5;text-transform:uppercase;">DVA VOLLEYBALL CLUB</div><h1 style="margin:6px 0 4px;font-size:20px;font-weight:900;color:#ffffff;">XÁC NHẬN LỊCH &amp; HƯỚNG DẪN ĐẾN SÂN</h1><div style="display:inline-block;margin-top:8px;padding:5px 14px;border-radius:999px;background-color:rgba(0,0,0,0.28);font-family:monospace;font-size:12px;color:#ffffff;font-weight:700;">MÃ ĐƠN: ${escapeHtml(p.registrationCode)}</div></td></tr><tr><td style="padding:20px;font-size:14px;line-height:1.6;color:#0f172a;background-color:#ffffff;"><p style="margin:0 0 14px;color:#334155;">Xin chào <strong style="color:#0f172a;">${escapeHtml(p.fullName)}</strong>, DVA Volleyball Club xác nhận lịch tập/giao lưu của bạn kèm hướng dẫn chi tiết đến sân như sau:</p><div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:16px;"><div style="font-size:12px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">📋 Thông Tin Khách Hàng &amp; Session Đã Đặt</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${infoTable}</table>${teamHtml}</div><div style="background-color:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:16px;"><div style="font-size:12px;font-weight:800;color:#c2410c;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">📍 Địa Điểm, Ảnh Cổng Sân &amp; Sơ Đồ Lối Vào (Venue Map)</div><div style="font-weight:800;color:#0f172a;font-size:15px;">${escapeHtml(p.courtName)}</div><div style="color:#334155;font-size:13px;margin:4px 0;">🏢 ${escapeHtml(p.courtAddress)}</div><div style="color:#475569;font-size:12.5px;margin-bottom:12px;">🅿️ ${escapeHtml(entryGuide)}</div><div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px;text-align:center;"><a href="${escapeHtml(gateImg)}" target="_blank" rel="noopener" style="display:block;text-decoration:none;"><img src="${escapeHtml(gateImg)}" alt="Ảnh cổng chính ${escapeHtml(p.courtName)}" style="width:100%;max-width:520px;height:auto;border-radius:10px;display:block;margin:0 auto;border:0;" /></a><div style="font-size:12px;font-weight:700;color:#0f172a;margin-top:8px;">🚪 Ảnh cổng chính nhà thi đấu · ${escapeHtml(p.courtAddress)}</div></div><div style="text-align:center;margin:14px 0;"><a href="${escapeHtml(p.mapsUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:11px 22px;border-radius:999px;background:linear-gradient(90deg,#dc2626,#f97316);color:#ffffff;text-decoration:none;font-weight:800;font-size:13px;">🗺️ Mở Google Maps chỉ đường →</a></div><div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px;text-align:center;"><a href="${escapeHtml(venueMapImg)}" target="_blank" rel="noopener" style="display:block;text-decoration:none;"><img src="${escapeHtml(venueMapImg)}" alt="Sơ đồ lối vào sân bóng (Venue Map)" style="width:100%;max-width:520px;height:auto;border-radius:10px;display:block;margin:0 auto;border:0;" /></a><div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-top:8px;">🗺️ Sơ đồ chi tiết lối di chuyển từ cổng vào thẳng sân bóng</div><div style="font-size:11.5px;color:#64748b;font-style:italic;margin-top:2px;">Detailed route diagram from the main gate to the volleyball court</div></div></div><div style="background-color:#fffbeb;border:1px solid #fde68a;border-left:4px solid #f59e0b;border-radius:14px;padding:16px;margin-bottom:16px;color:#78350f;"><div style="font-size:12px;font-weight:800;color:#92400e;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">⚠️ Lưu Ý Quan Trọng Trước Giờ Bóng Lăn</div><ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:#78350f;"><li>⏰ <strong>Thời gian có mặt:</strong> Vui lòng đến <strong>trước giờ hẹn 15 phút</strong> để gửi xe, khởi động và ghép đội hình.</li><li style="margin-top:6px;">👟 <strong>Trang phục &amp; Giày:</strong> Sử dụng <strong>giày thể thao đế sạch (indoor / non-marking)</strong>; tự chuẩn bị nước uống cá nhân (sân đã có sẵn lưới và bóng tiêu chuẩn <strong>Mikasa V200W</strong>).</li>${spiritHtml}</ul>${noteHtml}</div><div style="background-color:#f3e8ff;border:1px solid #ddd6fe;border-left:4px solid #7c3aed;border-radius:14px;padding:16px;color:#1e1b4b;"><div style="font-size:12px;font-weight:800;color:#5b21b6;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">ℹ️ Kênh Hỗ Trợ Trực Tiếp Quốc Duy (Nathan) / Direct Support</div><ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.75;color:#1e1b4b;"><li><strong>Instagram:</strong> <a href="https://instagram.com/_nathan.hq_" target="_blank" rel="noopener" style="color:#6d28d9;font-weight:700;text-decoration:none;">@_nathan.hq_</a></li><li><strong>WhatsApp:</strong> <a href="https://wa.me/84768299329" target="_blank" rel="noopener" style="color:#6d28d9;font-weight:700;text-decoration:none;">+84 768 299 329</a></li><li><strong>Zalo / Hotline:</strong> <a href="tel:0768299329" style="color:#6d28d9;font-weight:700;text-decoration:none;">0768 299 329</a></li><li><strong>Website:</strong> <a href="https://dva-volleyball-hanoi.com" target="_blank" rel="noopener" style="color:#6d28d9;font-weight:700;text-decoration:none;">https://dva-volleyball-hanoi.com</a></li></ul></div></td></tr><tr><td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 20px;text-align:center;font-size:11.5px;color:#64748b;">© ${new Date().getFullYear()} DVA Volleyball Club · ${escapeHtml(p.courtAddress)}</td></tr></table></body></html>`;
  if (!getResendApiKey()) throw new Error('RESEND_API_KEY chưa được cấu hình trên máy chủ.');
  const { data, error } = await getResendClient().emails.send({ from: getSenderEmail(), to: p.email.trim(), subject, html, replyTo: getAdminEmail() });
  if (error) throw new Error(error.message || 'Không thể gửi email qua Resend.');
  return { id: data?.id, subject, html };
}

export function buildTrainingFullSlotRejectionEmail(p: {
  fullName: string; registrationCode: string; packageName: string; preferredTime: string;
  fee: number; resolutionType: 'REFUND' | 'ROLLOVER' | 'NOT_PAID'; nextAvailableNote?: string;
  memberRegisterUrl?: string; clientBaseUrl?: string;
}): { subject: string; html: string; text: string } {
  const baseUrl = (p.clientBaseUrl || process.env.FRONTEND_URL || 'https://dva-volleyball-hanoi.com').replace(/\/+$/, '');
  const memberUrl = p.memberRegisterUrl?.trim() || `${baseUrl}/register`;
  const refundUrl = `${baseUrl}/services/training-scrimmage?refund=${encodeURIComponent(p.registrationCode)}`;
  const resType = p.resolutionType === 'ROLLOVER' || p.resolutionType === 'NOT_PAID' ? p.resolutionType : 'REFUND';
  const feeText = `${new Intl.NumberFormat('vi-VN').format(Number(p.fee) || 0)} VNĐ`;
  const statusTag = resType === 'REFUND' ? 'Hoàn tiền 100%' : resType === 'ROLLOVER' ? 'Bảo lưu sang buổi sau' : 'Hủy giữ chỗ (Chưa CK)';
  const subject = `[DVA Volleyball Club] Thông báo tình trạng chỗ buổi Open Scrimmage (${statusTag}) — Mã đơn ${p.registrationCode}`;
  const noteBlock = p.nextAvailableNote?.trim() ? `<div style="margin-top:10px;padding:9px 12px;background-color:#ffffff;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px;color:#1e293b;"><strong>Gợi ý buổi trống kế tiếp từ BTC:</strong> ${escapeHtml(p.nextAvailableNote.trim())}</div>` : '';
  const resolutionHtml = resType === 'REFUND'
    ? `<div style="background-color:#ecfdf5;border:1px solid #6ee7b7;border-left:4px solid #10b981;border-radius:14px;padding:16px;margin-bottom:16px;color:#065f46;"><div style="font-size:12px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">💚 Phương Án Xử Lý Phí — Hoàn Tiền 100%</div><p style="margin:0 0 12px;font-size:13.5px;line-height:1.65;color:#064e3b;">CLB xác nhận <strong>hoàn lại 100% số tiền ${feeText}</strong> bạn đã chuyển khoản. Nhấn nút bên dưới để nhập thông tin tài khoản nhận hoàn tiền nhanh (hoặc nhắn Zalo <strong>0768 299 329</strong>):</p><div style="text-align:center;margin:10px 0 4px;"><a href="${escapeHtml(refundUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:11px 22px;border-radius:999px;background-color:#059669;color:#ffffff;text-decoration:none;font-weight:800;font-size:13px;">💳 Nhập Thông Tin Nhận Hoàn Tiền →</a></div>${noteBlock}</div>`
    : resType === 'ROLLOVER'
      ? `<div style="background-color:#eff6ff;border:1px solid #93c5fd;border-left:4px solid #2563eb;border-radius:14px;padding:16px;margin-bottom:16px;color:#1e3a8a;"><div style="font-size:12px;font-weight:800;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">🔄 Phương Án Xử Lý Phí — Bảo Lưu Sang Buổi Kế Tiếp</div><p style="margin:0;font-size:13.5px;line-height:1.65;color:#1e3a8a;">CLB xác nhận <strong>bảo lưu nguyên vẹn khoản phí ${feeText}</strong> bạn đã chuyển khoản sang một buổi Open Scrimmage trống chỗ kế tiếp (không phát sinh thêm chi phí).</p>${noteBlock}</div>`
      : `<div style="background-color:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #475569;border-radius:14px;padding:16px;margin-bottom:16px;color:#0f172a;"><div style="font-size:12px;font-weight:800;color:#334155;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">ℹ️ Trạng Thái Giữ Chỗ — Chưa Chuyển Khoản</div><p style="margin:0;font-size:13.5px;line-height:1.65;color:#0f172a;">Vì buổi tập này các Member chính thức đã đăng ký kín sân, CLB xin phép <strong>hủy giữ chỗ cho mã đơn ${escapeHtml(p.registrationCode)}</strong> — bạn <strong>không cần thực hiện chuyển khoản</strong> cho ca này.</p>${noteBlock}</div>`;
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8" /><meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" /></head><body style="margin:0;padding:20px 10px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden;"><tr><td style="background-color:#c2410c;background:linear-gradient(135deg,#991b1b 0%,#c2410c 60%,#ea580c 100%);padding:24px 20px;text-align:center;"><div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#ffedd5;text-transform:uppercase;">DVA VOLLEYBALL CLUB</div><h1 style="margin:6px 0 4px;font-size:19px;font-weight:900;color:#ffffff;">THÔNG BÁO TÌNH TRẠNG CHỖ OPEN SCRIMMAGE</h1><div style="display:inline-block;margin-top:8px;padding:5px 14px;border-radius:999px;background-color:rgba(0,0,0,0.28);font-family:monospace;font-size:12px;color:#ffffff;font-weight:700;">MÃ ĐƠN: ${escapeHtml(p.registrationCode)}</div></td></tr><tr><td style="padding:20px;font-size:14px;line-height:1.65;color:#0f172a;background-color:#ffffff;"><div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:16px;"><p style="margin:0 0 10px;color:#0f172a;">Xin chào <strong>${escapeHtml(p.fullName)}</strong>,</p><p style="margin:0 0 10px;color:#334155;">Cảm ơn bạn đã quan tâm và đăng ký buổi <strong>${escapeHtml(p.packageName)}</strong> (<strong>${escapeHtml(p.preferredTime)}</strong> — Mã đơn <strong style="font-family:monospace;color:#c2410c;">${escapeHtml(p.registrationCode)}</strong>).</p><p style="margin:0;color:#334155;">Rất mong bạn thông cảm vì buổi giao lưu này <strong>các Member chính thức của DVA đã đăng ký kín sân</strong>, nên CLB chưa thể sắp xếp suất chơi vãng lai cho bạn trong ca này.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px;border-top:1px solid #e2e8f0;font-size:12.5px;"><tr><td style="padding:6px 0;color:#64748b;">Gói đăng ký</td><td style="padding:6px 0;text-align:right;font-weight:700;color:#0f172a;">${escapeHtml(p.packageName)}</td></tr><tr><td style="padding:6px 0;color:#64748b;border-top:1px solid #e2e8f0;">Lịch đã chọn</td><td style="padding:6px 0;text-align:right;font-weight:700;color:#0f172a;border-top:1px solid #e2e8f0;">${escapeHtml(p.preferredTime)}</td></tr><tr><td style="padding:6px 0;color:#64748b;border-top:1px solid #e2e8f0;">Phương án xử lý</td><td style="padding:6px 0;text-align:right;font-weight:800;color:#c2410c;border-top:1px solid #e2e8f0;">${statusTag}</td></tr></table></div>${resolutionHtml}<div style="background-color:#f3e8ff;border:1px solid #ddd6fe;border-left:4px solid #7c3aed;border-radius:14px;padding:18px;margin-bottom:16px;color:#1e1b4b;"><div style="font-size:12px;font-weight:800;color:#5b21b6;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">⭐ Mời Gia Nhập DVA Official Member</div><p style="margin:0 0 14px;font-size:13.5px;line-height:1.65;color:#1e1b4b;">Trở thành <strong>Thành viên chính thức (Member)</strong> của DVA Volleyball Club để <strong>luôn được ưu tiên giữ chỗ cố định trước khách vãng lai</strong> ở mọi buổi tập &amp; giao lưu, đồng thời hưởng mức phí hội viên ưu đãi hơn mỗi tháng.</p><div style="text-align:center;"><a href="${escapeHtml(memberUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 24px;border-radius:999px;background-color:#ea580c;color:#ffffff;text-decoration:none;font-weight:800;font-size:13.5px;">🏐 Đăng Ký Thành Viên DVA Ngay →</a></div></div><div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;color:#334155;font-size:13px;"><div style="font-size:12px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">📞 Hỗ Trợ Trực Tiếp — Đội Trưởng Hoàng Quốc Duy (Nathan)</div><div><strong>Zalo / Hotline:</strong> <a href="tel:0768299329" style="color:#c2410c;font-weight:700;text-decoration:none;">0768 299 329</a> · <strong>WhatsApp:</strong> <a href="https://wa.me/84768299329" target="_blank" rel="noopener" style="color:#c2410c;font-weight:700;text-decoration:none;">+84 768 299 329</a></div><div style="margin-top:4px;"><strong>Instagram:</strong> <a href="https://instagram.com/_nathan.hq_" target="_blank" rel="noopener" style="color:#c2410c;font-weight:700;text-decoration:none;">@_nathan.hq_</a> · <strong>Website:</strong> <a href="${escapeHtml(baseUrl)}" target="_blank" rel="noopener" style="color:#c2410c;font-weight:700;text-decoration:none;">${escapeHtml(baseUrl)}</a></div></div></td></tr><tr><td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:12px 20px;text-align:center;font-size:11.5px;color:#64748b;">© ${new Date().getFullYear()} DVA Volleyball Club Hanoi · Hẹn gặp lại bạn ở các buổi giao lưu sắp tới!</td></tr></table></body></html>`;
  const text = `Xin chào ${p.fullName}, buổi ${p.packageName} (${p.preferredTime} - Mã đơn ${p.registrationCode}) đã kín sân ưu tiên Member. Phương án: ${statusTag}.${resType === 'REFUND' ? ` Nhập thông tin hoàn tiền: ${refundUrl}` : ''}${p.nextAvailableNote?.trim() ? ` Gợi ý từ BTC: ${p.nextAvailableNote.trim()}` : ''} Đăng ký Member DVA: ${memberUrl} · Zalo Quốc Duy: 0768 299 329`;
  return { subject, html, text };
}

export async function sendTrainingFullSlotRejectionEmail(p: {
  email: string; fullName: string; registrationCode: string; packageName: string; preferredTime: string;
  fee: number; resolutionType: 'REFUND' | 'ROLLOVER' | 'NOT_PAID'; nextAvailableNote?: string;
  memberRegisterUrl?: string; clientBaseUrl?: string;
}): Promise<{ id?: string; subject: string; html: string }> {
  const { subject, html, text } = buildTrainingFullSlotRejectionEmail(p);
  if (!getResendApiKey()) throw new Error('RESEND_API_KEY chưa được cấu hình trên máy chủ.');
  const { data, error } = await getResendClient().emails.send({ from: getSenderEmail(), to: p.email.trim(), subject, html, text, replyTo: getAdminEmail() });
  if (error) throw new Error(error.message || 'Không thể gửi email qua Resend.');
  return { id: data?.id, subject, html };
}

export async function sendAdminRefundRequestEmail(p: {
  registrationCode: string; fullName: string; phone?: string; email?: string; packageName: string;
  fee: number; bankCode: string; bankName: string; accountNumber: string; accountHolder: string; qrUrl: string;
}): Promise<{ id?: string }> {
  const feeText = `${new Intl.NumberFormat('vi-VN').format(Number(p.fee) || 0)} VNĐ`;
  const subject = `[DVA Admin] Yêu cầu hoàn tiền ${feeText} — Mã đơn ${p.registrationCode} (${p.fullName})`;
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8" /><meta name="color-scheme" content="light" /></head><body style="margin:0;padding:18px 10px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;"><tr><td style="background:linear-gradient(135deg,#b45309,#ea580c);padding:18px 20px;text-align:center;color:#ffffff;"><div style="font-size:11px;font-weight:800;letter-spacing:1.5px;">DVA ADMIN REFUND ALERT</div><h1 style="margin:4px 0 0;font-size:18px;font-weight:900;">Yêu cầu hoàn tiền ${feeText}</h1></td></tr><tr><td style="padding:18px;font-size:13.5px;line-height:1.6;"><div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:14px;"><div><strong>Mã đơn:</strong> <span style="font-family:monospace;color:#c2410c;">${escapeHtml(p.registrationCode)}</span></div><div><strong>Khách hàng:</strong> ${escapeHtml(p.fullName)} (${escapeHtml(p.phone || p.email || '')})</div><div><strong>Gói:</strong> ${escapeHtml(p.packageName)} · <strong>Số tiền:</strong> <span style="color:#047857;font-weight:800;">${feeText}</span></div><hr style="border:none;border-top:1px solid #e2e8f0;margin:10px 0;" /><div><strong>Ngân hàng:</strong> ${escapeHtml(p.bankName)} (${escapeHtml(p.bankCode)})</div><div><strong>Số tài khoản:</strong> <span style="font-family:monospace;font-weight:800;">${escapeHtml(p.accountNumber)}</span></div><div><strong>Chủ tài khoản:</strong> <strong>${escapeHtml(p.accountHolder)}</strong></div></div><div style="text-align:center;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;"><div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:8px;">📱 Quét mã VietQR để chuyển hoàn tiền ngay</div><img src="${escapeHtml(p.qrUrl)}" alt="VietQR Hoàn Tiền" style="width:260px;max-width:100%;height:auto;border-radius:10px;display:block;margin:0 auto;" /></div></td></tr></table></body></html>`;
  if (!getResendApiKey()) return {};
  const { data } = await getResendClient().emails.send({ from: getSenderEmail(), to: getAdminEmail(), subject, html });
  return { id: data?.id };
}

// ============================================================================
// 3. LUỒNG GỬI EMAIL ĐĂNG KÝ THÀNH VIÊN MỚI (NEW MEMBER APPLICATION)
// ============================================================================
export async function sendMemberRegistrationEmail(
  member: MemberEmailPayload
): Promise<boolean> {
  const recipientEmail = (member.gmail || member.email || '').trim();
  const passId = (member.passId || member.id || 'DVA-PASS').trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!recipientEmail || !emailRegex.test(recipientEmail)) {
    console.warn('[Resend Mailer Warning] Bỏ qua gửi email thành viên vì địa chỉ email không hợp lệ:', recipientEmail);
    return false;
  }

  if (!getResendApiKey()) {
    console.warn(
      '[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Vui lòng thêm RESEND_API_KEY vào .env hoặc biến môi trường Render.'
    );
    return false;
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();

  try {
    const formattedPosition = formatMemberPosition(member.position);
    const computedQr = buildMemberClubEntryVietQr(
      member.fullName,
      member.zalo || '',
      member.entryFee ?? 100000
    );
    const transferContent = member.transferContent || computedQr.transferContent;
    const vietQrUrl = member.vietqrUrl || computedQr.vietqrUrl;

    const memberHtml = getMemberRegistrationHtml({
      pass_id: passId,
      full_name: member.fullName,
      dob: member.dob || '',
      gender: member.gender ?? null,
      position: member.position,
      formatted_position: formattedPosition,
      level: member.level,
      jersey_number:
        member.desiredJerseyNumber !== undefined && member.desiredJerseyNumber !== null
          ? member.desiredJerseyNumber
          : '',
      height: member.height,
      weight: member.weight,
      spike_reach: member.spikeReach,
      block_reach: member.blockReach,
      zalo: member.zalo,
      email: recipientEmail,
      instagram: member.instagram || 'None',
      rotation_knowledge: member.rotationKnowledge || '',
      hometown_country: member.hometownCountry || '',
      experience: member.experience,
      preferred_days: member.preferredDays,
      transfer_content: transferContent,
      vietqr_url: vietQrUrl,
    });

    let memberMailSent = false;
    try {
      const { data, error } = await client.emails.send({
        from: sender,
        to: recipientEmail,
        subject: `[DVA Volleyball] Tiếp nhận hồ sơ thành viên mới / New Member Application - ${member.fullName}`,
        html: memberHtml,
        replyTo: admin,
      });

      if (error) {
        console.warn(
          `[Resend Mailer Warning] Không thể gửi email thành viên tới ${recipientEmail}:`,
          error.message
        );
      } else {
        console.log(
          `[Resend Mailer] ✅ Đã gửi email xác nhận thành viên tới ${recipientEmail} (ID: ${data?.id})`
        );
        memberMailSent = true;
      }
    } catch (sendErr: any) {
      console.warn(
        `[Resend Mailer Warning] Lỗi ngoại lệ khi gửi email thành viên tới ${recipientEmail}:`,
        sendErr?.message || sendErr
      );
    }

    return memberMailSent;
  } catch (err: any) {
    console.warn(`[Resend Mailer General Warning] Lỗi xử lý gửi mail thành viên:`, err?.message || err);
    return false;
  }
}

// ============================================================================
// 4. HÀM GỬI THÔNG BÁO TỔNG QUÁT TỚI ADMIN (SEND ADMIN NOTIFICATION)
// ============================================================================
export async function sendAdminNotification(
  payload: AdminNotificationPayload
): Promise<boolean> {
  if (!getResendApiKey()) {
    console.warn(
      '[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Bỏ qua gửi email Admin.'
    );
    return false;
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const adminEmail = getAdminEmail();

  const type = payload.type || 'BOOK_COURT';
  const code = (payload.code || payload.bookingCode || 'N/A').trim();
  const title = (payload.title || payload.moduleName || 'Đơn đăng ký mới').trim();
  const customerName = (payload.customerName || payload.fullName || 'Khách hàng').trim();
  const phone = (payload.phone || '').trim();
  const email = (payload.email || '').trim() || undefined;
  const rawAmount = payload.amount;
  const amount =
    rawAmount !== undefined && rawAmount !== null && rawAmount !== ''
      ? Number(rawAmount)
      : undefined;
  const transferContent = (payload.transferContent || '').trim() || undefined;
  const detailRows: AdminNotificationDetail[] = Array.isArray(payload.details)
    ? payload.details.filter(
        (d) => d && d.label && d.value !== undefined && d.value !== null && String(d.value).trim() !== ''
      )
    : [];
  const details =
    typeof payload.details === 'string'
      ? payload.details.trim() || undefined
      : detailRows.length === 0
        ? (payload.notes || '').trim() || undefined
        : undefined;

  const dedupKey = `${type}:${code}`;
  if (code && code !== 'N/A' && isRecentDuplicateAlert(dedupKey, 5000)) {
    console.log(`[Resend Mailer] ℹ️ Đã gửi thông báo cho đơn ${code} gần đây, bỏ qua trùng lặp.`);
    return true;
  }

  try {
    const formattedAmount =
      amount !== undefined && !Number.isNaN(amount)
        ? `${Number(amount).toLocaleString('vi-VN')} đ`
        : '';
    const subject = `🚨 [DVA ADMIN ALERT] ${title} - ${customerName}${formattedAmount ? ' - ' + formattedAmount : ''}`;

    const detailRowsHtml = detailRows
      .map(
        (row) => `
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; vertical-align: top;">${escapeHtml(row.label)}:</td>
            <td style="padding: 8px 0; color: #ffffff;">${escapeHtml(String(row.value).trim())}</td>
          </tr>`
      )
      .join('');

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #0f172a; color: #f8fafc; border-radius: 12px; max-width: 600px;">
        <h2 style="color: #f97316; border-bottom: 2px solid #334155; padding-bottom: 10px; margin-top: 0;">
          🚨 CÓ ĐƠN ĐĂNG KÝ MỚI
        </h2>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 15px;">
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; width: 140px;">Dịch vụ:</td>
            <td style="padding: 8px 0; font-weight: bold; color: #ffffff;">${escapeHtml(title)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Mã đơn:</td>
            <td style="padding: 8px 0; font-weight: bold; color: #38bdf8;">${escapeHtml(code)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Họ và tên:</td>
            <td style="padding: 8px 0; font-weight: bold; color: #ffffff;">${escapeHtml(customerName)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Số điện thoại:</td>
            <td style="padding: 8px 0;"><a href="tel:${escapeHtml(phone)}" style="color: #38bdf8; text-decoration: none; font-weight: bold;">${escapeHtml(phone)}</a></td>
          </tr>
          ${
            email
              ? `
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Email:</td>
            <td style="padding: 8px 0; color: #ffffff;">${escapeHtml(email)}</td>
          </tr>`
              : ''
          }
          ${
            formattedAmount
              ? `
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Số tiền:</td>
            <td style="padding: 8px 0; font-weight: bold; color: #4ade80; font-size: 16px;">${escapeHtml(formattedAmount)}</td>
          </tr>`
              : ''
          }
          ${
            transferContent
              ? `
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Nội dung CK:</td>
            <td style="padding: 8px 0; font-family: monospace; font-weight: bold; color: #facc15;">${escapeHtml(transferContent)}</td>
          </tr>`
              : ''
          }
          ${detailRowsHtml}
          ${
            details
              ? `
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Thông tin thêm:</td>
            <td style="padding: 8px 0; color: #ffffff;">${escapeHtml(details)}</td>
          </tr>`
              : ''
          }
        </table>
        <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #334155; font-size: 12px; color: #64748b; text-align: center;">
          Hệ thống Quản lý DVA Volleyball Club • Gửi tự động qua Resend
        </div>
      </div>
    `.trim();

    const { error } = await client.emails.send({
      from: sender,
      to: adminEmail,
      subject,
      html: htmlContent,
      replyTo: email || undefined,
    });

    if (error) {
      console.warn(`[Resend Mailer Warning] Lỗi gửi email tới Admin (${adminEmail}):`, error.message);
      return false;
    }

    console.log(`[Resend Mailer] ✅ Đã gửi email thông báo tới Admin (${adminEmail}) thành công!`);
    return true;
  } catch (error: any) {
    console.warn(
      `[Resend Mailer Warning] Lỗi ngoại lệ khi gửi email tới Admin (${adminEmail}):`,
      error?.message || error
    );
    return false;
  }
}

export const sendAdminNotificationEmail = sendAdminNotification;
export const notifyAdminNewSubmission = sendAdminNotification;

// ============================================================================
// 5. HTML GENERATOR 4: THÔNG TIN SESSION CHO KHÁCH VÃNG LAI (GUEST SESSION)
// ============================================================================
export function getGuestSessionEmailHtml(data: {
  full_name: string;
  phone: string;
  guest_email: string;
  height?: number | string;
  weight?: number | string;
  position: string;
  position_privilege: string;
  level: string;
  session_date: string;
  session_time: string;
  court_address: string;
  amount: number;
  formatted_amount: string;
  transfer_content: string;
  vietqr_url: string;
  notes?: string;
  already_paid?: boolean;
}): string {
  const isPaid = Boolean(data.already_paid);
  const hotline = process.env.HOTLINE || '0768 299 329';
  const gateImg = COURT_GATE_IMAGE;
  const guideImg = DEFAULT_COURT_GUIDE_IMAGE;
  const mapsLink = COURT_DEFAULT_MAPS_URL;
  const addressText = data.court_address || COURT_DEFAULT_ADDRESS;

  const isFixed =
    (data.position_privilege || '').toUpperCase() === 'FIXED' ||
    (data.position_privilege || '').toLowerCase().includes('cố định');
  const privilegeText = isFixed
    ? 'Cố định vị trí (Fixed Position)'
    : 'Xoay vòng vị trí (Random / Rotation Position)';

  const heightWeightText =
    data.height || data.weight
      ? `${data.height ? `${escapeHtml(data.height)} cm` : '--'} / ${data.weight ? `${escapeHtml(data.weight)} kg` : '--'}`
      : 'Chưa cập nhật / Not provided';

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Thông tin Session / Scrimmage Session Details - ${escapeHtml(data.full_name)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          
          <!-- Header Banner (Gradient Tím - Xanh Thể Thao DVA) -->
          <tr>
            <td style="background:linear-gradient(135deg, #7c3aed 0%, #6366f1 50%, #4338ca 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#ede9fe;margin-bottom:6px;">
                DVA VOLLEYBALL HANOI
              </div>
              <h1 style="margin:0;font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                THÔNG TIN SESSION
              </h1>
              <div style="font-size:13px;font-weight:700;color:#ddd6fe;margin-top:4px;letter-spacing:0.5px;">
                SCRIMMAGE SESSION DETAILS
              </div>
              <div style="margin-top:12px;">
                <span style="display:inline-block;background:rgba(0,0,0,0.35);padding:6px 16px;border-radius:20px;border:1px solid rgba(255,255,255,0.25);font-family:monospace;font-size:13px;color:#ede9fe;font-weight:700;">
                  CÚ PHÁP CK: ${escapeHtml(data.transfer_content)}
                </span>
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f8fafc;">
                Xin chào / Dear <strong>${escapeHtml(data.full_name)}</strong>,
              </p>
              <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                Chào mừng bạn tham gia ca giao lưu bóng chuyền (Scrimmage Session) tại <strong style="color:#a78bfa;">DVA Volleyball Hanoi</strong>! Dưới đây là thông tin chi tiết buổi chơi và hướng dẫn chuyển khoản giữ chỗ:
              </p>
              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#94a3b8;font-style:italic;">
                Welcome to the volleyball scrimmage session at <strong style="color:#a78bfa;">DVA Volleyball Hanoi</strong>! Below are your session details and reservation instructions:
              </p>

              <!-- Thông tin chi tiết Session (Song ngữ) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:18px;margin-bottom:24px;">
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Họ và tên<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Full Name</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                    ${escapeHtml(data.full_name)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Số điện thoại<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Phone Number</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#38bdf8;text-align:right;">
                    ${escapeHtml(data.phone || 'N/A')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Chiều cao - Cân nặng<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Height - Weight</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${heightWeightText}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Vị trí thi đấu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Position</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:700;color:#38bdf8;text-align:right;">
                    ${escapeHtml(data.position)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Đặc quyền vị trí<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Position Privilege</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#c084fc;text-align:right;">
                    ${escapeHtml(privilegeText)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Cấp độ<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Level</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#e0f2fe;text-align:right;font-weight:600;">
                    ${escapeHtml(data.level)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Ngày thi đấu<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Session Date</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                    ${escapeHtml(data.session_date)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Khung giờ<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Time Slot</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#38bdf8;text-align:right;font-family:monospace;">
                    ${escapeHtml(data.session_time)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Địa chỉ sân<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Court Address</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(addressText)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Ghi chú<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Notes</span>
                  </td>
                  <td style="padding:9px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#cbd5e1;text-align:right;">
                    ${escapeHtml(data.notes || 'None / Không có')}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0 4px;font-size:13px;color:#94a3b8;">
                    ${isPaid ? 'Trạng thái thanh toán<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Payment Status</span>' : 'Phí giữ chỗ<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Reservation Fee</span>'}
                  </td>
                  <td style="padding:12px 0 4px;font-size:16px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                    ${isPaid ? '<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(16,185,129,0.18);border:1px solid #10b981;color:#34d399;font-size:12px;font-weight:800;">✅ ĐÃ THANH TOÁN / PAID</span>' : escapeHtml(data.formatted_amount)}
                  </td>
                </tr>
                ${isPaid ? '' : `<tr>
                  <td style="padding:9px 0 4px;font-size:13px;color:#94a3b8;">
                    Cú pháp chuyển khoản<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Transfer Content</span>
                  </td>
                  <td style="padding:9px 0 4px;font-size:13px;font-family:monospace;font-weight:700;color:#facc15;text-align:right;">
                    ${escapeHtml(data.transfer_content)}
                  </td>
                </tr>`}
              </table>

              ${isPaid ? `<!-- XÁC NHẬN ĐÃ THANH TOÁN (KHÔNG GỬI LẠI VIETQR) -->
              <div style="background-color:rgba(16,185,129,0.12);border-left:4px solid #10b981;border-radius:12px;padding:16px 20px;margin-bottom:24px;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#34d399;margin-bottom:8px;">
                  ✅ ĐÃ THANH TOÁN / PAYMENT CONFIRMED (PAID)
                </div>
                <p style="margin:0 0 8px;font-size:13.5px;line-height:1.6;color:#d1fae5;">
                  <strong>VI:</strong> DVA đã xác nhận khoản thanh toán của bạn — slot chơi của bạn đã được giữ chính thức, bạn <strong>không cần chuyển khoản thêm</strong>.
                </p>
                <p style="margin:0 0 12px;font-size:12.5px;line-height:1.6;color:#cbd5e1;font-style:italic;">
                  <strong>EN:</strong> Your payment has been confirmed — your session spot is secured and <strong>no further transfer is required</strong>.
                </p>
                <p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:#fed7aa;">
                  ⏰ <strong>VI:</strong> Vui lòng có mặt trước giờ bóng lăn <strong>15 phút</strong> để khởi động và ghép đội.
                </p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#e2e8f0;font-style:italic;">
                  ⏰ <strong>EN:</strong> Please arrive <strong>15 minutes</strong> before the session starts for warm-up and team setup.
                </p>
              </div>` : `<!-- KHỐI MÃ VIETQR THANH TOÁN TỰ ĐỘNG (QR PAYMENT BOX) -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;text-align:center;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#a78bfa;margin-bottom:4px;">
                  💳 MÃ VIETQR THANH TOÁN GIỮ CHỖ TỰ ĐỘNG
                </div>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:14px;font-style:italic;">
                  AUTOMATED VIETQR RESERVATION PAYMENT
                </div>

                <!-- Dòng nhắc nhở thân thiện (Song ngữ) -->
                <div style="margin:0 auto 16px auto;padding:12px 16px;background:rgba(124,58,237,0.1);border-radius:10px;border-left:3px solid #7c3aed;text-align:left;max-width:520px;">
                  <p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#ede9fe;">
                    💬 <strong>VI:</strong> Quét mã QR bằng ứng dụng ngân hàng bất kỳ để được tự động điền số tiền và nội dung chuyển khoản chính xác nhất.
                  </p>
                  <p style="margin:0;font-size:12px;line-height:1.5;color:#cbd5e1;font-style:italic;">
                    💬 <strong>EN:</strong> Scan the QR code using any banking app to automatically fill in the exact amount and transfer reference.
                  </p>
                </div>

                <!-- Ảnh VietQR -->
                <div style="margin:12px auto;display:inline-block;">
                  <img src="${escapeHtml(data.vietqr_url)}" alt="Mã VietQR thanh toán giữ chỗ" style="max-width:100%;width:240px;height:auto;border-radius:12px;display:block;margin:0 auto;border:1px solid #334155;box-shadow:0 4px 14px rgba(0,0,0,0.4);" />
                </div>
                <p style="margin:6px 0 16px 0;font-size:12px;color:#94a3b8;line-height:1.4;">
                  (Mở app ngân hàng bất kỳ để quét mã VietQR tự động điền số tiền và nội dung)<br />
                  <span style="font-size:11px;font-style:italic;">Open any banking app to scan VietQR with auto-filled amount and reference</span>
                </p>

                <!-- Bảng chi tiết chuyển khoản -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:14px 16px;margin:0 auto;max-width:520px;text-align:left;">
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Ngân hàng thụ hưởng / Bank
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                      MBBank (Ngân hàng Quân Đội)
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Số tài khoản / Account Number
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:800;color:#38bdf8;text-align:right;font-family:monospace;">
                      0002090671521
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Chủ tài khoản / Account Name
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#f8fafc;text-align:right;">
                      HOANG QUOC DUY
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:12.5px;color:#94a3b8;">
                      Số tiền / Amount
                    </td>
                    <td style="padding:7px 0;border-bottom:1px solid #1e293b;font-size:14px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                      ${escapeHtml(data.formatted_amount)}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0 2px 0;font-size:12.5px;color:#94a3b8;">
                      Cú pháp chuyển khoản / Transfer Content
                    </td>
                    <td style="padding:8px 0 2px 0;text-align:right;">
                      <strong style="color:#facc15;font-family:monospace;font-size:13px;background:rgba(250,204,21,0.15);padding:3px 8px;border-radius:6px;display:inline-block;">
                        ${escapeHtml(data.transfer_content)}
                      </strong>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- KHUNG LƯU Ý QUAN TRỌNG (NOTICE BOX - SONG NGỮ BẮT BUỘC) -->
              <div style="background-color:rgba(239,68,68,0.12);border-left:4px solid #ef4444;border-radius:12px;padding:16px 20px;margin-bottom:24px;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#fca5a5;margin-bottom:8px;">
                  ⚠️ LƯU Ý THANH TOÁN QUAN TRỌNG / IMPORTANT PAYMENT NOTICE
                </div>
                <p style="margin:0 0 10px;font-size:13.5px;line-height:1.6;color:#fecaca;">
                  <strong>VI:</strong> Vui lòng hoàn tất thanh toán trước ít nhất <strong>6 tiếng</strong> trước khi diễn ra buổi tập để giữ chỗ chính thức. Nếu quá thời gian trên, slot sẽ được nhường cho VĐV khác.
                </p>
                <p style="margin:0 0 14px;font-size:12.5px;line-height:1.6;color:#e2e8f0;font-style:italic;">
                  <strong>EN:</strong> Please complete your payment at least <strong>6 hours</strong> prior to the session to secure your spot. Otherwise, the reservation will be released to other players.
                </p>
                <p style="margin:0 0 6px;font-size:13.5px;line-height:1.6;color:#fed7aa;">
                  ⏰ <strong>VI:</strong> Vui lòng có mặt trước giờ tập <strong>15 phút</strong> để khởi động và chuẩn bị thể lực.
                </p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#e2e8f0;font-style:italic;">
                  ⏰ <strong>EN:</strong> Please arrive <strong>15 minutes</strong> before the session starts for warm-up and preparation.
                </p>
              </div>`}

              <!-- MỤC CHỈ ĐƯỜNG & HƯỚNG DẪN VÀO SÂN (ĐẦY ĐỦ 2 KHỐI ẢNH + GOOGLE MAPS BUTTON) -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;">
                <h3 style="margin:0 0 4px;font-size:15px;font-weight:800;color:#f8fafc;letter-spacing:0.5px;">
                  📍 ĐỊA ĐIỂM SÂN THI ĐẤU &amp; HƯỚNG DẪN ĐƯỜNG ĐI
                </h3>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:12px;font-style:italic;">
                  VENUE LOCATION &amp; ENTRANCE GUIDE
                </div>
                
                <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                  🏢 <strong>Địa chỉ sân / Venue Address:</strong> <span style="color:#a78bfa;font-weight:700;">${escapeHtml(addressText)}</span>
                </p>
                
                <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#94a3b8;">
                  Nhấn vào nút bên dưới để mở Google Maps dẫn đường trực tiếp đến cổng sân bóng:<br />
                  <span style="font-size:12px;font-style:italic;">Click the button below to open directions on Google Maps:</span>
                </p>

                <!-- Nút bấm Google Maps -->
                <div style="text-align:center;margin:16px 0 20px 0;">
                  <a href="${escapeHtml(mapsLink)}" target="_blank" style="display:inline-block;background:linear-gradient(135deg, #7c3aed 0%, #6366f1 100%);color:#ffffff;font-weight:800;font-size:14px;padding:13px 28px;border-radius:8px;text-decoration:none;box-shadow:0 4px 14px rgba(99,102,241,0.4);">
                    🗺️ Mở Chỉ Đường Trên Google Maps / Open in Google Maps
                  </a>
                </div>

                <!-- Khối ảnh 1: Cổng vào sân 155 Trường Chinh -->
                <div style="margin:16px 0;background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px;text-align:center;">
                  <a href="${escapeHtml(gateImg)}" target="_blank" style="text-decoration:none;display:block;">
                    <img src="${escapeHtml(gateImg)}" alt="Cổng vào sân 155 Trường Chinh" style="max-width:100%;height:auto;display:block;margin:0 auto;border-radius:8px;border:0;" />
                  </a>
                  <p style="font-size:12.5px;color:#cbd5e1;margin-top:10px;margin-bottom:2px;font-weight:600;">
                    🚪 Hình ảnh cổng vào địa điểm thi đấu: 155 Trường Chinh, Thanh Xuân, Hà Nội
                  </p>
                  <p style="font-size:11.5px;color:#94a3b8;margin:0;font-style:italic;">
                    Main Entrance Gate: 155 Truong Chinh, Thanh Xuan, Hanoi
                  </p>
                </div>

                <!-- Khối ảnh 2: Sơ đồ chi tiết lối vào sân -->
                <div style="margin:16px 0;background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px;text-align:center;">
                  <a href="${escapeHtml(guideImg)}" target="_blank" style="text-decoration:none;display:block;">
                    <img src="${escapeHtml(guideImg)}" alt="Sơ đồ lối vào sân bóng" style="max-width:100%;height:auto;display:block;margin:0 auto;border-radius:8px;border:0;" />
                  </a>
                  <p style="font-size:12.5px;color:#cbd5e1;margin-top:10px;margin-bottom:2px;font-weight:600;">
                    🗺️ Sơ đồ chi tiết lối di chuyển từ cổng vào thẳng sân bóng
                  </p>
                  <p style="font-size:11.5px;color:#94a3b8;margin:0;font-style:italic;">
                    Detailed route diagram from the main gate to the volleyball court
                  </p>
                </div>
              </div>

              <!-- THÔNG BÁO LIÊN HỆ & KÊNH HỖ TRỢ TRỰC TIẾP (QUỐC DUY / NATHAN) -->
              <div style="background-color:rgba(124,58,237,0.1);border-left:4px solid #7c3aed;border-radius:12px;padding:16px 20px;margin-bottom:24px;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#c084fc;margin-bottom:10px;">
                  ℹ️ KÊNH HỖ TRỢ TRỰC TIẾP QUỐC DUY (NATHAN) / DIRECT SUPPORT
                </div>
                
                <div style="font-size:13.5px;line-height:1.6;color:#ede9fe;margin-bottom:10px;">
                  <p style="margin:0 0 6px;">
                    <strong>VI:</strong> Nếu bạn cần hỗ trợ thêm thông tin về ca đấu hoặc tìm vị trí sân khi đến nơi, vui lòng liên hệ trực tiếp với Quốc Duy qua:
                  </p>
                  <ul style="margin:0;padding-left:20px;line-height:1.7;">
                    <li>Instagram: <a href="https://instagram.com/_nathan.hq_" target="_blank" style="color:#a78bfa;font-weight:700;text-decoration:none;">@_nathan.hq_</a></li>
                    <li>WhatsApp: <a href="https://wa.me/84768299329" target="_blank" style="color:#a78bfa;font-weight:700;text-decoration:none;">+84 768 299 329</a></li>
                    <li>Zalo / Hotline: <a href="tel:0768299329" style="color:#a78bfa;font-weight:700;text-decoration:none;">0768 299 329</a></li>
                  </ul>
                </div>

                <div style="font-size:12.5px;line-height:1.6;color:#cbd5e1;font-style:italic;">
                  <p style="margin:0 0 6px;">
                    <strong>EN:</strong> If you need any assistance regarding the session or finding the court, feel free to reach out directly to Quoc Duy via:
                  </p>
                  <ul style="margin:0;padding-left:20px;line-height:1.7;">
                    <li>Instagram: <a href="https://instagram.com/_nathan.hq_" target="_blank" style="color:#a78bfa;font-weight:700;text-decoration:none;">@_nathan.hq_</a></li>
                    <li>WhatsApp: <a href="https://wa.me/84768299329" target="_blank" style="color:#a78bfa;font-weight:700;text-decoration:none;">+84 768 299 329</a></li>
                    <li>Zalo / Hotline: <a href="tel:0768299329" style="color:#a78bfa;font-weight:700;text-decoration:none;">0768 299 329</a></li>
                  </ul>
                </div>
              </div>

              <!-- Lời chúc (Song ngữ) -->
              <div style="margin:24px 0 0;padding:14px;background:#0b0f19;border-radius:12px;text-align:center;border:1px dashed #334155;">
                <p style="margin:0 0 6px;font-size:13.5px;line-height:1.6;color:#cbd5e1;font-weight:600;">
                  Chúc bạn có một buổi thi đấu thăng hoa, nhiều pha bóng mãn nhãn và tràn đầy năng lượng cùng DVA! 🏐🔥
                </p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#94a3b8;font-style:italic;">
                  Wishing you high-flying spikes and a fantastic scrimmage match with DVA! 🏐🔥
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#090d16;padding:20px 32px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
              © ${new Date().getFullYear()} DVA Volleyball Club · 155 Trường Chinh, Thanh Xuân, Hà Nội<br />
              Hotline / Zalo: ${escapeHtml(hotline)} · Instagram: @_nathan.hq_
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// ============================================================================
// 6. LUỒNG GỬI EMAIL SESSION KHÁCH VÃNG LAI (GUEST SESSION EMAIL)
// ============================================================================
export async function sendGuestSessionEmail(
  payload: GuestSessionEmailPayload
): Promise<boolean> {
  const recipientEmail = (payload.guestEmail || '').trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!recipientEmail || !emailRegex.test(recipientEmail)) {
    console.warn('[Resend Mailer Warning] Bỏ qua gửi email session vì email khách không hợp lệ:', recipientEmail);
    return false;
  }

  if (!getResendApiKey()) {
    console.warn(
      '[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Bỏ qua gửi email session cho khách.'
    );
    return false;
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();

  try {
    const formattedAmount = new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(Number(payload.amount) || 0);

    const transferContent =
      (payload.transferContent && payload.transferContent.trim()) ||
      generateGuestSessionTransferDescription(
        payload.fullName,
        payload.sessionDate,
        payload.sessionTime,
        payload.position
      );

    const vietQrUrl = `https://img.vietqr.io/image/MB-0002090671521-compact2.png?amount=${Number(payload.amount) || 0}&addInfo=${encodeURIComponent(transferContent)}&accountName=HOANG%20QUOC%20DUY`;

    const courtAddress = payload.courtAddress || COURT_DEFAULT_ADDRESS;

    const guestHtml = getGuestSessionEmailHtml({
      full_name: payload.fullName || 'Khách vãng lai',
      phone: payload.phone || '',
      guest_email: recipientEmail,
      height: payload.height,
      weight: payload.weight,
      position: payload.position,
      position_privilege: payload.positionPrivilege,
      level: payload.level,
      session_date: payload.sessionDate,
      session_time: payload.sessionTime,
      court_address: courtAddress,
      amount: Number(payload.amount) || 0,
      formatted_amount: formattedAmount,
      transfer_content: transferContent,
      vietqr_url: vietQrUrl,
      notes: payload.notes || 'Không có',
      already_paid: Boolean(payload.alreadyPaid),
    });

    let guestMailSent = false;
    try {
      const { data, error } = await client.emails.send({
        from: sender,
        to: recipientEmail,
        subject: `[DVA Volleyball Hanoi] Thông tin tham gia Session / Scrimmage Session Details - ${payload.fullName}`,
        html: guestHtml,
        replyTo: admin,
      });

      if (error) {
        console.warn(
          `[Resend Mailer Warning] Không thể gửi email session cho ${recipientEmail}:`,
          error.message
        );
      } else {
        console.log(
          `[Resend Mailer] ✅ Đã gửi email thông tin session tới ${recipientEmail} (ID: ${data?.id})`
        );
        guestMailSent = true;
      }
    } catch (sendErr: any) {
      console.warn(
        `[Resend Mailer Warning] Lỗi ngoại lệ khi gửi email session tới ${recipientEmail}:`,
        sendErr?.message || sendErr
      );
    }

    // Gửi email notify ngắn gọn về hòm thư Admin (non-blocking)
    try {
      const privilegeLabel =
        (payload.positionPrivilege || '').toUpperCase() === 'FIXED' ||
        (payload.positionPrivilege || '').toLowerCase().includes('cố định')
          ? 'Cố định'
          : 'Xoay vòng';

      const adminSubject = `[DVA Admin] Đã phát thông tin Session cho khách: ${payload.fullName} (${payload.position}) - ${payload.sessionDate}`;
      const adminHtml = `
        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #0f172a; color: #f8fafc; border-radius: 12px; max-width: 600px;">
          <h2 style="color: #8b5cf6; border-bottom: 2px solid #334155; padding-bottom: 10px; margin-top: 0;">
            🏐 [DVA Admin] Đã phát thông tin Session cho Khách Vãng Lai
          </h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 15px;">
            <tr><td style="padding: 6px 0; color: #94a3b8; width: 140px;">Khách hàng:</td><td style="padding: 6px 0; font-weight: bold; color: #ffffff;">${escapeHtml(payload.fullName)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Email:</td><td style="padding: 6px 0; color: #38bdf8;">${escapeHtml(recipientEmail)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Số điện thoại:</td><td style="padding: 6px 0;"><a href="tel:${escapeHtml(payload.phone)}" style="color: #38bdf8; text-decoration: none;">${escapeHtml(payload.phone)}</a></td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Vị trí / Đặc quyền:</td><td style="padding: 6px 0; color: #ffffff;">${escapeHtml(payload.position)} (${escapeHtml(privilegeLabel)})</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Cấp độ:</td><td style="padding: 6px 0; color: #ffffff;">${escapeHtml(payload.level)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Ngày tập:</td><td style="padding: 6px 0; font-weight: bold; color: #ffffff;">${escapeHtml(payload.sessionDate)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Khung giờ:</td><td style="padding: 6px 0; color: #38bdf8;">${escapeHtml(payload.sessionTime)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Mức phí giữ chỗ:</td><td style="padding: 6px 0; font-weight: bold; color: #4ade80; font-size: 16px;">${escapeHtml(formattedAmount)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Cú pháp CK:</td><td style="padding: 6px 0; font-family: monospace; font-weight: bold; color: #facc15;">${escapeHtml(transferContent)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Ghi chú:</td><td style="padding: 6px 0; color: #cbd5e1;">${escapeHtml(payload.notes || 'Không có')}</td></tr>
          </table>
          <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #334155; font-size: 12px; color: #64748b; text-align: center;">
            Hệ thống Quản lý DVA Volleyball Club • Gửi tự động qua Resend
          </div>
        </div>
      `.trim();

      const { error: adminError } = await client.emails.send({
        from: sender,
        to: admin,
        subject: adminSubject,
        html: adminHtml,
        replyTo: recipientEmail || undefined,
      });

      if (adminError) {
        console.warn(
          `[Resend Mailer Warning] Không thể gửi thông báo Admin session cho ${payload.fullName}:`,
          adminError.message
        );
      } else {
        console.log(`[Resend Mailer] 📢 Đã gửi thông báo Admin cho session khách: ${payload.fullName}`);
      }
    } catch (adminErr: any) {
      console.warn(
        `[Resend Mailer Warning] Lỗi ngoại lệ khi gửi thông báo Admin cho session khách ${payload.fullName}:`,
        adminErr?.message || adminErr
      );
    }

    return guestMailSent;
  } catch (err: any) {
    console.warn(`[Resend Mailer General Warning] Lỗi xử lý gửi email session khách:`, err?.message || err);
    return false;
  }
}

// ============================================================================
// 7. LUỒNG EMAIL DVA SHOP (PHASE 2): CHẶNG 1 (XÁC NHẬN ĐƠN + VIETQR) & CHẶNG 2 (SHIPPING UPDATE)
// ============================================================================
export interface ShopOrderEmailItem {
  productName: string;
  category?: string;
  sku?: string;
  size?: string;
  color?: string;
  quantity: number;
  unitPrice: number;
  height?: number;
  weight?: number;
  customName?: string;
  customNumber?: string;
}

export interface ShopOrderEmailPayload {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  socialLink?: string | null;
  deliveryMethod: 'COURT_PICKUP' | 'HOME_DELIVERY' | string;
  shippingAddress?: string | null;
  totalAmount: number;
  status: string;
  transferContent: string;
  notes?: string | null;
  trackingCode?: string | null;
  carrier?: string | null;
  shippingNotes?: string | null;
  items: ShopOrderEmailItem[];
}

export async function sendShopOrderConfirmationEmail(
  order: ShopOrderEmailPayload
): Promise<boolean> {
  const recipientEmail = (order.customerEmail || '').trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!recipientEmail || !emailRegex.test(recipientEmail)) {
    console.warn('[Shop Mailer Notice] Bỏ qua gửi email đơn hàng Shop vì email trống hoặc không hợp lệ:', recipientEmail);
    return false;
  }

  if (!getResendApiKey()) {
    console.warn('[Shop Mailer Notice] RESEND_API_KEY chưa được cấu hình.');
    return false;
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();
  const hotline = process.env.HOTLINE || '0768 299 329';

  try {
    const formattedTotal = `${(Number(order.totalAmount) || 0).toLocaleString('vi-VN')} đ`;
    const cleanTransfer = removeVietnameseTones(order.transferContent || `DVA JSY ${order.orderCode.slice(-6)}`).trim().toUpperCase();
    const vietQrUrl = buildBookingVietQrUrl(Number(order.totalAmount) || 0, cleanTransfer);

    const isHomeDelivery = String(order.deliveryMethod).toUpperCase() === 'HOME_DELIVERY';
    const deliveryLabelVi = isHomeDelivery
      ? 'Giao hàng tận nơi (Ship COD — Người nhận tự thanh toán phí ship)'
      : 'Nhận trực tiếp tại Sân DVA (BTL Thông Tin - 155 Trường Chinh) — Miễn phí';
    const deliveryLabelEn = isHomeDelivery
      ? 'Home Delivery (Courier COD — Recipient pays shipping fee upon delivery)'
      : 'Pick up at DVA Court (BTL Thong Tin - 155 Truong Chinh) — Free';
    const addressDisplay = isHomeDelivery
      ? order.shippingAddress || 'Theo địa chỉ khách cung cấp'
      : COURT_DEFAULT_ADDRESS;

    const itemsRowsHtml = (order.items || [])
      .map((item) => {
        const sizeBadge = [item.size, item.color].filter(Boolean).join(' / ') || 'Free Size';
        const customParts = [
          item.customName ? `Tên in / Print Name: <strong style="color:#facc15;">${escapeHtml(item.customName)}</strong>` : '',
          item.customNumber !== undefined && item.customNumber !== '' ? `Số áo / No: <strong style="color:#38bdf8;">#${escapeHtml(item.customNumber)}</strong>` : '',
          item.height || item.weight ? `Thông số: ${escapeHtml(item.height || '--')}cm / ${escapeHtml(item.weight || '--')}kg` : '',
        ].filter(Boolean);
        const customHtml = customParts.length > 0
          ? `<div style="margin-top:4px;font-size:11.5px;color:#cbd5e1;">${customParts.join(' | ')}</div>`
          : '';
        return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;">
              <div style="font-weight:700;color:#ffffff;">${escapeHtml(item.productName)}</div>
              <div style="font-size:11.5px;color:#94a3b8;margin-top:2px;">
                Size / Phân loại: <strong style="color:#38bdf8;">${escapeHtml(sizeBadge)}</strong> · SL / Qty: <strong>×${Number(item.quantity) || 1}</strong>
              </div>
              ${customHtml}
            </td>
            <td style="padding:10px 0;border-bottom:1px solid #1e293b;font-size:13px;font-weight:700;color:#4ade80;text-align:right;font-family:monospace;vertical-align:top;">
              ${((Number(item.unitPrice) || 0) * (Number(item.quantity) || 1)).toLocaleString('vi-VN')} đ
            </td>
          </tr>
        `;
      })
      .join('');

    const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Xác nhận đơn hàng DVA Store / Order Confirmation - ${escapeHtml(order.orderCode)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          <tr>
            <td style="background:linear-gradient(135deg, #8b0000 0%, #ea580c 55%, #f59e0b 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#fef3c7;margin-bottom:6px;">
                DVA OFFICIAL STORE
              </div>
              <h1 style="margin:0;font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                XÁC NHẬN ĐƠN HÀNG
              </h1>
              <div style="font-size:13px;font-weight:700;color:#fef3c7;margin-top:4px;letter-spacing:0.5px;">
                MERCHANDISE ORDER CONFIRMATION
              </div>
              <div style="margin-top:12px;">
                <span style="display:inline-block;background:rgba(0,0,0,0.35);padding:6px 16px;border-radius:20px;border:1px solid rgba(255,255,255,0.25);font-family:monospace;font-size:13px;color:#fef3c7;font-weight:700;">
                  MÃ ĐƠN / ORDER CODE: ${escapeHtml(order.orderCode)}
                </span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#f8fafc;">
                Xin chào / Dear <strong>${escapeHtml(order.customerName)}</strong>,
              </p>
              <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                Cảm ơn bạn đã đặt mua trang phục và phụ kiện chính hãng tại <strong>DVA Store</strong>! Đơn hàng của bạn đã được ghi nhận trên hệ thống.
              </p>
              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#94a3b8;font-style:italic;">
                Thank you for ordering official club gear from DVA Store! Below is your order summary and VietQR payment instruction:
              </p>

              <!-- Danh sách sản phẩm -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:18px;margin-bottom:20px;">
                ${itemsRowsHtml}
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Hình thức nhận hàng<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Delivery Method</span>
                  </td>
                  <td style="padding:10px 0;border-bottom:1px solid #1e293b;font-size:12.5px;font-weight:700;color:#f97316;text-align:right;">
                    ${escapeHtml(deliveryLabelVi)}<br />
                    <span style="font-size:11px;color:#94a3b8;font-weight:normal;font-style:italic;">${escapeHtml(deliveryLabelEn)}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#94a3b8;">
                    Địa chỉ nhận / Điểm nhận<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Pickup / Shipping Address</span>
                  </td>
                  <td style="padding:10px 0;border-bottom:1px solid #1e293b;font-size:13px;color:#f8fafc;text-align:right;">
                    ${escapeHtml(addressDisplay)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0 4px;font-size:13px;color:#94a3b8;">
                    Tổng thanh toán<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Total Amount</span>
                  </td>
                  <td style="padding:12px 0 4px;font-size:17px;font-weight:800;color:#4ade80;text-align:right;font-family:monospace;">
                    ${escapeHtml(formattedTotal)} <span style="font-size:12px;color:#94a3b8;font-weight:600;">(${escapeHtml(order.status)})</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:9px 0 4px;font-size:13px;color:#94a3b8;">
                    Nội dung chuyển khoản<br /><span style="font-size:11px;color:#64748b;font-style:italic;">Transfer Content</span>
                  </td>
                  <td style="padding:9px 0 4px;font-size:13px;font-family:monospace;font-weight:700;color:#facc15;text-align:right;">
                    ${escapeHtml(cleanTransfer)}
                  </td>
                </tr>
              </table>

              <!-- Khối VietQR -->
              <div style="background-color:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:24px;text-align:center;">
                <div style="font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#facc15;margin-bottom:4px;">
                  💳 MÃ VIETQR THANH TOÁN ĐƠN HÀNG DVA STORE
                </div>
                <div style="font-size:12px;font-weight:600;color:#94a3b8;margin-bottom:14px;font-style:italic;">
                  AUTOMATED VIETQR MERCHANDISE PAYMENT (MB BANK - 0002090671521 - HOANG QUOC DUY)
                </div>
                <div style="margin:12px auto;display:inline-block;">
                  <img src="${escapeHtml(vietQrUrl)}" alt="Mã VietQR thanh toán DVA Store" style="max-width:100%;width:240px;height:auto;border-radius:12px;display:block;margin:0 auto;border:1px solid #334155;" />
                </div>
                <p style="margin:8px 0 0;font-size:12px;color:#94a3b8;">
                  Nội dung CK / Reference: <strong style="color:#facc15;font-family:monospace;">${escapeHtml(cleanTransfer)}</strong>
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#090d16;padding:20px 32px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
              © ${new Date().getFullYear()} DVA Volleyball Club · 155 Trường Chinh, Thanh Xuân, Hà Nội · Hotline/Zalo: ${escapeHtml(hotline)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();

    const { error } = await client.emails.send({
      from: sender,
      to: recipientEmail,
      subject: `[DVA Store] Xác nhận đơn hàng / Order Confirmation #${order.orderCode}`,
      html,
      replyTo: admin,
    });

    if (error) {
      console.warn(`[Shop Mailer Warning] Không thể gửi email xác nhận đơn ${order.orderCode}:`, error.message);
      return false;
    }

    console.log(`[Shop Mailer] ✅ Đã gửi email Chặng 1 (Order Confirmation) tới ${recipientEmail} cho đơn ${order.orderCode}`);
    return true;
  } catch (err: any) {
    console.warn(`[Shop Mailer Error] Lỗi ngoại lệ khi gửi email đơn ${order.orderCode}:`, err?.message || err);
    return false;
  }
}

export async function sendShopOrderShippingEmail(
  order: ShopOrderEmailPayload
): Promise<boolean> {
  const recipientEmail = (order.customerEmail || '').trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!recipientEmail || !emailRegex.test(recipientEmail)) {
    console.warn('[Shop Shipping Mailer Warning] Email khách hàng trống hoặc không hợp lệ:', recipientEmail);
    return false;
  }

  if (!getResendApiKey()) {
    console.warn('[Shop Shipping Mailer Warning] RESEND_API_KEY chưa được cấu hình.');
    return false;
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();
  const hotline = process.env.HOTLINE || '0768 299 329';

  try {
    const isHomeDelivery = String(order.deliveryMethod).toUpperCase() === 'HOME_DELIVERY';
    const headlineVi = isHomeDelivery
      ? 'ĐƠN HÀNG ĐANG ĐƯỢC GIAO ĐẾN BẠN!'
      : 'ĐỒNG PHỤC & PHỤ KIỆN ĐÃ SẴN SÀNG TẠI SÂN DVA!';
    const headlineEn = isHomeDelivery
      ? 'YOUR ORDER IS ON THE WAY (SHIPPED)'
      : 'READY FOR PICK-UP AT DVA COURT (BTL THONG TIN)';

    const instructionVi = isHomeDelivery
      ? `Đơn hàng của bạn đã được bàn giao cho đơn vị vận chuyển để giao tới địa chỉ: <strong>${escapeHtml(order.shippingAddress || 'Theo địa chỉ đăng ký')}</strong>. Vui lòng giữ liên lạc điện thoại (<strong>${escapeHtml(order.customerPhone)}</strong>) và thanh toán cước vận chuyển (Ship COD) trực tiếp cho nhân viên bưu tá khi nhận hàng.`
      : `Đơn hàng của bạn đã được chuẩn bị xong và mang ra <strong>Sân bóng chuyền BTL Thông Tin (155 Trường Chinh, Thanh Xuân, Hà Nội)</strong>. Bạn có thể đến nhận trực tiếp từ Ban Quản Lý CLB (HLV Hoàng Quốc Duy) vào các khung giờ tập luyện hoặc giao lưu tại sân (Miễn phí nhận tại sân).`;

    const instructionEn = isHomeDelivery
      ? `Your order has been handed over to our courier partner for delivery to: <strong>${escapeHtml(order.shippingAddress || 'Registered address')}</strong>. Please keep your phone (<strong>${escapeHtml(order.customerPhone)}</strong>) reachable and pay the courier shipping fee directly (COD) upon receiving the parcel.`
      : `Your order is ready and waiting at <strong>DVA Court — BTL Thong Tin (155 Truong Chinh, Thanh Xuan, Hanoi)</strong>. You can pick it up directly from Coach Hoang Quoc Duy during our training sessions or pickup games (Free Court Pick-up).`;

    const itemsSummary = (order.items || [])
      .map((item) => {
        const printSpec = [item.customName, item.customNumber ? `#${item.customNumber}` : ''].filter(Boolean).join(' ');
        const customTag = printSpec ? ` [In áo: ${printSpec}]` : '';
        return `• <strong>${escapeHtml(item.productName)}</strong> (${escapeHtml(item.size || 'Free Size')}) ×${item.quantity}${escapeHtml(customTag)}`;
      })
      .join('<br />');

    // Khối chi tiết vận chuyển / nhận hàng chuyên biệt
    let fulfillmentBlockHtml = '';
    if (isHomeDelivery) {
      fulfillmentBlockHtml = `
        <!-- Khối Mã vận đơn & COD cho Giao Hàng Tận Nơi -->
        <div style="background-color:#0f172a;border:1px solid #0284c7;border-radius:14px;padding:18px 20px;margin-bottom:20px;text-align:center;">
          <div style="font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#38bdf8;margin-bottom:6px;">
            📦 MÃ VẬN ĐƠN THEO DÕI / TRACKING CODE
          </div>
          <div style="font-size:22px;font-weight:900;font-family:monospace;color:#facc15;letter-spacing:1.5px;">
            ${escapeHtml(order.trackingCode || 'Đang cập nhật mã bưu tá')}
          </div>
          ${
            order.carrier
              ? `<div style="font-size:12px;color:#94a3b8;margin-top:6px;">Đơn vị vận chuyển / Courier: <strong style="color:#ffffff;">${escapeHtml(order.carrier)}</strong></div>`
              : ''
          }
        </div>

        <div style="background:rgba(234,179,8,0.1);border-left:4px solid #eab308;border-radius:10px;padding:14px 18px;margin-bottom:20px;font-size:13px;line-height:1.6;color:#fef08a;">
          <strong>⚠️ LƯU Ý VỀ CƯỚC VẬN CHUYỂN (SHIP COD):</strong><br />
          Phí vận chuyển sẽ do quý khách tự thanh toán trực tiếp (COD) cho nhân viên bưu tá khi nhận kiện hàng.<br />
          <span style="font-size:11.5px;color:#cbd5e1;font-style:italic;">Please note: Recipient pays the courier shipping fee directly (COD) upon receiving the package.</span>
        </div>
      `;
    } else {
      fulfillmentBlockHtml = `
        <!-- Khối Thông Tin Nhận Hàng Trực Tiếp Tại Sân -->
        <div style="background-color:#0f172a;border:1px solid #10b981;border-radius:14px;padding:18px 20px;margin-bottom:20px;text-align:center;">
          <div style="font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#34d399;margin-bottom:6px;">
            📍 ĐIỂM NHẬN HÀNG TRỰC TIẾP / FREE COURT PICK-UP
          </div>
          <div style="font-size:16px;font-weight:800;color:#ffffff;margin-bottom:4px;">
            Sân Bóng Chuyền BTL Thông Tin
          </div>
          <div style="font-size:13px;color:#cbd5e1;line-height:1.6;">
            155 Trường Chinh, P. Phương Liệt, Q. Thanh Xuân, Hà Nội
          </div>
          <div style="margin-top:12px;padding:10px 14px;background:rgba(16,185,129,0.1);border-radius:8px;border:1px dashed #10b981;font-size:12.5px;color:#6ee7b7;text-align:left;line-height:1.6;">
            🏐 <strong>Hướng dẫn nhận đồ:</strong> Đồng phục / phụ kiện của bạn đã sẵn sàng tại sân bóng DVA (155 Trường Chinh). Bạn có thể đến nhận trực tiếp từ Ban Quản Lý CLB (HLV Hoàng Quốc Duy) trong các buổi tập hoặc giao lưu gần nhất.
            <div style="font-size:11.5px;color:#cbd5e1;margin-top:4px;font-style:italic;">Your gear is ready! You can pick it up directly from Coach Hoang Quoc Duy at DVA Court during our training sessions or pickup games.</div>
          </div>
        </div>
      `;
    }

    const shippingNoteHtml = order.shippingNotes
      ? `<div style="background:#1e293b;border-radius:10px;padding:12px 16px;margin-bottom:20px;font-size:13px;line-height:1.6;color:#e2e8f0;">
           <strong style="color:#f8fafc;">Ghi chú từ DVA Store:</strong> ${escapeHtml(order.shippingNotes)}
         </div>`
      : '';

    const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cập nhật vận chuyển DVA Store / Shipping Update - ${escapeHtml(order.orderCode)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          <tr>
            <td style="background:linear-gradient(135deg, #0284c7 0%, #2563eb 55%, #1d4ed8 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#bae6fd;margin-bottom:6px;">
                DVA OFFICIAL STORE · CHẶNG 2 / STAGE 2 FULFILLMENT
              </div>
              <h1 style="margin:0;font-size:21px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                🚚 ${headlineVi}
              </h1>
              <div style="font-size:12.5px;font-weight:700;color:#e0f2fe;margin-top:4px;letter-spacing:0.5px;">
                ${headlineEn}
              </div>
              <div style="margin-top:12px;">
                <span style="display:inline-block;background:rgba(0,0,0,0.35);padding:6px 16px;border-radius:20px;border:1px solid rgba(255,255,255,0.25);font-family:monospace;font-size:13px;color:#e0f2fe;font-weight:700;">
                  MÃ ĐƠN / ORDER: ${escapeHtml(order.orderCode)}
                </span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#f8fafc;">
                Xin chào / Dear <strong>${escapeHtml(order.customerName)}</strong>,
              </p>
              <div style="background-color:rgba(56,189,248,0.1);border-left:4px solid #38bdf8;border-radius:12px;padding:16px 18px;margin-bottom:22px;">
                <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#f0f9ff;">
                  <strong>VI:</strong> ${instructionVi}
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#bae6fd;font-style:italic;">
                  <strong>EN:</strong> ${instructionEn}
                </p>
              </div>

              ${fulfillmentBlockHtml}
              ${shippingNoteHtml}

              <div style="background-color:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:18px;margin-bottom:20px;">
                <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:#94a3b8;margin-bottom:10px;letter-spacing:0.5px;">
                  Chi tiết sản phẩm / Order Items
                </div>
                <div style="font-size:13.5px;line-height:1.8;color:#f8fafc;">
                  ${itemsSummary}
                </div>
                <div style="margin-top:14px;padding-top:12px;border-top:1px solid #1e293b;display:flex;justify-content:space-between;font-size:13.5px;">
                  <span style="color:#94a3b8;">Tổng giá trị đơn / Total: </span>
                  <strong style="color:#4ade80;font-family:monospace;">${(Number(order.totalAmount) || 0).toLocaleString('vi-VN')} đ (SHIPPED)</strong>
                </div>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#94a3b8;text-align:center;">
                Cần hỗ trợ nhận hàng, vui lòng liên hệ Quốc Duy qua Hotline/Zalo: <strong style="color:#ffffff;">${escapeHtml(hotline)}</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#090d16;padding:20px 32px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
              © ${new Date().getFullYear()} DVA Volleyball Club · 155 Trường Chinh, Thanh Xuân, Hà Nội
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();

    const { error } = await client.emails.send({
      from: sender,
      to: recipientEmail,
      subject: `[DVA Store] Thông báo giao hàng / Shipping Update #${order.orderCode}`,
      html,
      replyTo: admin,
    });

    if (error) {
      console.warn(`[Shop Shipping Mailer Warning] Không thể gửi email vận chuyển đơn ${order.orderCode}:`, error.message);
      return false;
    }

    console.log(`[Shop Shipping Mailer] ✅ Đã gửi email Chặng 2 (Shipping Update) tới ${recipientEmail} cho đơn ${order.orderCode}`);
    return true;
  } catch (err: any) {
    console.warn(`[Shop Shipping Mailer Error] Lỗi ngoại lệ khi gửi email vận chuyển đơn ${order.orderCode}:`, err?.message || err);
    return false;
  }
}

export interface TournamentRegistrationEmailPayload {
  tournamentName: string;
  tournamentSlug: string;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  location: string;
  teamName: string;
  captainName: string;
  captainEmail: string;
  captainPhone: string;
  playerCount: number;
  entryFeeAmount: number;
  transferContent: string;
}

export async function sendTournamentRegistrationEmail(
  payload: TournamentRegistrationEmailPayload
): Promise<boolean> {
  try {
    const recipient = (payload.captainEmail || '').trim().toLowerCase();
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return false;
    }
    const apiKey = getResendApiKey();
    if (!apiKey) {
      console.warn('[Tournament Mailer] RESEND_API_KEY not configured; skipping email.');
      return false;
    }
    const client = getResendClient();
    const sender = getSenderEmail();
    const admin = getAdminEmail();
    const qrUrl = buildBookingVietQrUrl(payload.entryFeeAmount, payload.transferContent);
    const feeText =
      payload.entryFeeAmount > 0
        ? `${Number(payload.entryFeeAmount).toLocaleString('vi-VN')} đ`
        : '0 đ (Free / Waived)';

    const scheduleText = formatTournamentScheduleDisplay({
      startDate: payload.startDate,
      endDate: payload.endDate,
      startTime: payload.startTime,
      endTime: payload.endTime,
    });

    const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>Tournament Registration - ${escapeHtml(payload.teamName)}</title></head>
<body style="margin:0;padding:0;background-color:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f19;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#8b0000 0%,#ea580c 100%);padding:26px 28px;text-align:center;">
              <div style="font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#fed7aa;margin-bottom:6px;">
                DVA VOLLEYBALL CLUB · TOURNAMENT ENTRY
              </div>
              <h1 style="margin:0;font-size:20px;font-weight:900;color:#ffffff;">
                🏆 ${escapeHtml(payload.tournamentName)}
              </h1>
              <div style="margin-top:10px;font-size:12px;color:#ffedd5;">
                Team Registration Received / Đã tiếp nhận đăng ký đội thi đấu
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px;font-size:14px;color:#f8fafc;">
                Dear Captain <strong>${escapeHtml(payload.captainName)}</strong> (Team <strong>${escapeHtml(payload.teamName)}</strong>),
              </p>
              <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#cbd5e1;">
                Your team roster (${payload.playerCount} athletes) has been recorded. Your official tournament slot will be locked once your entry fee transfer is verified.<br/>
                <em>Hồ sơ đội bóng (${payload.playerCount} VĐV) đã được ghi nhận. Suất thi đấu chính thức sẽ được khóa ngay sau khi BTC xác nhận lệ phí.</em>
              </p>

              <div style="background:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:16px;margin-bottom:18px;font-size:13px;line-height:1.7;">
                <div><span style="color:#94a3b8;">Tournament Date / Ngày thi đấu:</span> <strong style="color:#ffffff;">${escapeHtml(scheduleText)}</strong></div>
                <div><span style="color:#94a3b8;">Venue / Địa điểm:</span> <strong style="color:#ffffff;">${escapeHtml(payload.location)}</strong></div>
                <div><span style="color:#94a3b8;">Entry Fee / Lệ phí giải:</span> <strong style="color:#facc15;">${feeText}</strong></div>
                <div><span style="color:#94a3b8;">Transfer Memo / Nội dung CK:</span> <strong style="color:#fb923c;font-family:monospace;">${escapeHtml(payload.transferContent)}</strong></div>
              </div>

              ${
                payload.entryFeeAmount > 0
                  ? `<div style="text-align:center;background:#ffffff;border-radius:14px;padding:16px;margin-bottom:18px;">
                       <img src="${qrUrl}" alt="VietQR Payment" width="210" height="210" style="display:block;margin:0 auto;" />
                       <div style="font-size:11px;font-weight:700;color:#334155;margin-top:8px;">MB Bank · ${VIETQR_ACCOUNT_NO} · ${VIETQR_ACCOUNT_NAME}</div>
                     </div>`
                  : ''
              }

              <div style="font-size:12px;color:#94a3b8;text-align:center;">
                Hotline / Zalo BTC: <strong style="color:#ffffff;">0768 299 329</strong>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

    const { error } = await client.emails.send({
      from: sender,
      to: recipient,
      subject: `[DVA Tournament] Registration & VietQR - ${payload.teamName} (${payload.tournamentName})`,
      html,
      replyTo: admin,
    });

    if (error) {
      console.warn('[Tournament Mailer Warning]:', error.message);
      return false;
    }
    return true;
  } catch (err: any) {
    console.warn('[Tournament Mailer Error]:', err?.message || err);
    return false;
  }
}

// ============================================================================
// 8. LUỒNG GỬI EMAIL HẸN LỊCH TRY-OUT CHO ỨNG VIÊN (TRY-OUT INVITATION)
// ============================================================================
export interface TryoutInvitationEmailPayload {
  applicationId: string;
  fullName: string;
  position: string;
  level?: string;
  phone?: string;
  toEmail: string;
  date: string; // YYYY-MM-DD
  timeSlot: string;
  notes?: string;
  paymentStatus?: 'PENDING' | 'PAID' | string;
}

export async function sendTryoutInvitationEmail(
  payload: TryoutInvitationEmailPayload
): Promise<{ sent: boolean; messageId?: string; error?: string }> {
  const recipientEmail = (payload.toEmail || '').trim().toLowerCase();
  if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    return { sent: false, error: 'Invalid recipient email address' };
  }

  if (!getResendApiKey()) {
    console.warn('[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Bỏ qua gửi email hẹn lịch Try-Out.');
    return { sent: false, error: 'RESEND_API_KEY is not configured' };
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();
  const hotline = process.env.HOTLINE || '0768 299 329';
  const dayInfo = getTryoutDayInfo(payload.date);

  const html = buildTryoutInvitationEmailHtml({
    fullName: payload.fullName,
    position: payload.position,
    level: payload.level,
    phone: payload.phone,
    toEmail: recipientEmail,
    date: payload.date,
    dayLabel: dayInfo.combinedLabel,
    timeSlot: payload.timeSlot,
    notes: payload.notes,
    paymentStatus: payload.paymentStatus,
    hotline,
  });

  try {
    const subjectDate = dayInfo.valid ? `${dayInfo.viDay} ${dayInfo.formattedDate}` : payload.date;
    const { data, error } = await client.emails.send({
      from: sender,
      to: recipientEmail,
      subject: `[DVA Volleyball Club] Thư mời tham gia Try-Out / Try-Out Invitation - ${payload.fullName} (${subjectDate})`,
      html,
      replyTo: admin,
    });

    if (error) {
      console.warn(`[Resend Mailer Warning] Lỗi gửi email hẹn lịch Try-Out tới ${recipientEmail}:`, error.message);
      return { sent: false, error: error.message };
    }

    console.log(`[Resend Mailer] ✅ Đã gửi thư mời Try-Out tới ${recipientEmail} (ID: ${data?.id})`);

    // Gửi bản sao thông báo ngắn tới Admin (non-blocking)
    try {
      const adminHtml = `
        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #0f172a; color: #f8fafc; border-radius: 12px; max-width: 600px;">
          <h2 style="color: #f97316; border-bottom: 2px solid #334155; padding-bottom: 10px; margin-top: 0;">
            📅 [DVA Admin] Đã gửi thư mời Try-Out cho VĐV: ${escapeHtml(payload.fullName)}
          </h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 12px;">
            <tr><td style="padding: 6px 0; color: #94a3b8; width: 140px;">Ứng viên:</td><td style="padding: 6px 0; font-weight: bold; color: #ffffff;">${escapeHtml(payload.fullName)} (${escapeHtml(payload.position)})</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Email nhận:</td><td style="padding: 6px 0; color: #38bdf8;">${escapeHtml(recipientEmail)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">SĐT / Zalo:</td><td style="padding: 6px 0; color: #ffffff;">${escapeHtml(payload.phone || 'N/A')}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Thời gian hẹn:</td><td style="padding: 6px 0; font-weight: bold; color: #fb923c;">${escapeHtml(dayInfo.combinedLabel)} · ${escapeHtml(dayInfo.formattedDate)} (${escapeHtml(payload.timeSlot)})</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Trạng thái phí:</td><td style="padding: 6px 0; font-weight: bold; color: ${payload.paymentStatus === 'PAID' ? '#4ade80' : '#fbbf24'};">${escapeHtml(payload.paymentStatus || 'PENDING')}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Ghi chú HLV:</td><td style="padding: 6px 0; color: #cbd5e1;">${escapeHtml(payload.notes || 'Không có')}</td></tr>
          </table>
          <div style="margin-top: 18px; padding-top: 12px; border-top: 1px solid #334155; font-size: 12px; color: #64748b; text-align: center;">
            Hệ thống Quản lý DVA Volleyball Club • Gửi tự động qua Resend
          </div>
        </div>
      `.trim();

      await client.emails.send({
        from: sender,
        to: admin,
        subject: `[DVA Admin] Đã hẹn Try-Out: ${payload.fullName} (${payload.position}) - ${dayInfo.formattedDate} ${payload.timeSlot}`,
        html: adminHtml,
        replyTo: recipientEmail,
      });
    } catch (adminErr: any) {
      console.warn('[Resend Mailer Warning] Không thể gửi notify Admin Try-Out:', adminErr?.message || adminErr);
    }

    return { sent: true, messageId: data?.id };
  } catch (err: any) {
    const msg = err?.message || 'Unknown Resend error';
    console.warn(`[Resend Mailer Warning] Ngoại lệ khi gửi thư mời Try-Out tới ${recipientEmail}:`, msg);
    return { sent: false, error: msg };
  }
}

// ============================================================================
// 9. LUỒNG GỬI EMAIL KẾT QUẢ TRY-OUT (APPROVED ZALO/IG BY LEVEL | REJECTED FEEDBACK)
// ============================================================================
export interface TryoutResultEmailPayload {
  applicationId: string;
  fullName: string;
  position: string;
  level: string;
  toEmail: string;
  outcome: 'APPROVED' | 'REJECTED';
  scores?: {
    physical?: number;
    technique?: number;
    tactical?: number;
    attitude?: number;
    total?: number;
  } | null;
  coachNotes?: string;
}

export async function sendTryoutResultEmail(
  payload: TryoutResultEmailPayload
): Promise<{ sent: boolean; messageId?: string; error?: string }> {
  const recipientEmail = (payload.toEmail || '').trim().toLowerCase();
  if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    return { sent: false, error: 'Invalid recipient email address' };
  }

  if (!getResendApiKey()) {
    console.warn('[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Bỏ qua gửi email kết quả Try-Out.');
    return { sent: false, error: 'RESEND_API_KEY is not configured' };
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();
  const hotline = process.env.HOTLINE || '0768 299 329';

  const html = buildTryoutResultEmailHtml({
    fullName: payload.fullName,
    position: payload.position,
    level: payload.level,
    outcome: payload.outcome,
    scores: payload.scores,
    coachNotes: payload.coachNotes,
    hotline,
  });

  const isApproved = payload.outcome === 'APPROVED';
  const subject = isApproved
    ? `[DVA Volleyball Club] 🎉 Chúc mừng bạn trúng tuyển đội hình ${payload.level} / Try-Out Accepted - ${payload.fullName}`
    : `[DVA Volleyball Club] Kết quả đánh giá Try-Out & Nhận xét chuyên môn / Try-Out Feedback - ${payload.fullName}`;

  try {
    const { data, error } = await client.emails.send({
      from: sender,
      to: recipientEmail,
      subject,
      html,
      replyTo: admin,
    });

    if (error) {
      console.warn(`[Resend Mailer Warning] Lỗi gửi email kết quả Try-Out tới ${recipientEmail}:`, error.message);
      return { sent: false, error: error.message };
    }

    console.log(`[Resend Mailer] ✅ Đã gửi email kết quả Try-Out (${payload.outcome}) tới ${recipientEmail} (ID: ${data?.id})`);

    // Notify Admin non-blocking
    try {
      const totalScore = payload.scores?.total ? `${payload.scores.total}/20` : 'Chưa chấm';
      const adminHtml = `
        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #0f172a; color: #f8fafc; border-radius: 12px; max-width: 600px;">
          <h2 style="color: ${isApproved ? '#10b981' : '#f59e0b'}; border-bottom: 2px solid #334155; padding-bottom: 10px; margin-top: 0;">
            ${isApproved ? '🎉 [DVA Admin] Đã gửi thư CHÚC MỪNG TRÚNG TUYỂN' : '🏐 [DVA Admin] Đã gửi thư KẾT QUẢ TRY-OUT (CHƯA ĐẠT)'}
          </h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 12px;">
            <tr><td style="padding: 6px 0; color: #94a3b8; width: 140px;">Ứng viên:</td><td style="padding: 6px 0; font-weight: bold; color: #ffffff;">${escapeHtml(payload.fullName)} (${escapeHtml(payload.position)} · ${escapeHtml(payload.level)})</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Kết luận:</td><td style="padding: 6px 0; font-weight: bold; color: ${isApproved ? '#4ade80' : '#fca5a5'};">${escapeHtml(payload.outcome)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Tổng điểm:</td><td style="padding: 6px 0; font-family: monospace; color: #fbbf24;">${escapeHtml(totalScore)}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Nhận xét HLV:</td><td style="padding: 6px 0; color: #cbd5e1;">${escapeHtml(payload.coachNotes || 'Không có')}</td></tr>
          </table>
          <div style="margin-top: 18px; padding-top: 12px; border-top: 1px solid #334155; font-size: 12px; color: #64748b; text-align: center;">
            Hệ thống Quản lý DVA Volleyball Club • Gửi tự động qua Resend
          </div>
        </div>
      `.trim();

      await client.emails.send({
        from: sender,
        to: admin,
        subject: `[DVA Admin] Kết quả Try-Out (${payload.outcome}): ${payload.fullName} - ${payload.level}`,
        html: adminHtml,
        replyTo: recipientEmail,
      });
    } catch (adminErr: any) {
      console.warn('[Resend Mailer Warning] Không thể gửi notify Admin kết quả Try-Out:', adminErr?.message || adminErr);
    }

    return { sent: true, messageId: data?.id };
  } catch (err: any) {
    const msg = err?.message || 'Unknown Resend error';
    console.warn(`[Resend Mailer Warning] Ngoại lệ khi gửi email kết quả Try-Out tới ${recipientEmail}:`, msg);
    return { sent: false, error: msg };
  }
}

export interface TournamentSelectionEmailPayload {
  toEmail: string;
  fullName: string;
  phone: string;
  position: string;
  jerseyNumber?: number | null;
  decision: 'SELECTED' | 'RESERVE' | 'REJECTED';
  tournamentName: string;
  tournamentSlug: string;
  scheduleText: string;
  location: string;
  mapsUrl?: string | null;
  feePerPlayer: number;
  gatheringNote?: string | null;
  templateType?: TournamentMailTemplate;
  teamName?: string; practiceDate?: string; practiceTime?: string; callTime?: string; tournamentHours?: string;
}

export function buildTournamentCheckInVietQr(
  slug: string,
  fullName: string,
  phone: string,
  amount: number
): { transferContent: string; vietqrUrl: string; amount: number } {
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const transferContent = buildTournamentCheckInVietQrMemo(slug, fullName, phone);
  const vietqrUrl = buildBookingVietQrUrl(safeAmount, transferContent);
  return { transferContent, vietqrUrl, amount: safeAmount };
}

export async function sendTournamentSelectionResultEmail(
  payload: TournamentSelectionEmailPayload
): Promise<{ sent: boolean; messageId?: string; error?: string }> {
  const recipientEmail = (payload.toEmail || '').trim().toLowerCase();
  if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    return { sent: false, error: 'Địa chỉ email người nhận không hợp lệ' };
  }

  if (!getResendApiKey()) {
    console.warn('[Resend Mailer Warning] RESEND_API_KEY chưa được cấu hình. Bỏ qua gửi email kết quả giải mời.');
    return { sent: false, error: 'RESEND_API_KEY chưa được cấu hình trên server' };
  }

  const client = getResendClient();
  const sender = getSenderEmail();
  const admin = getAdminEmail();
  const hotline = process.env.HOTLINE || '0768 299 329';

  const safeName = escapeHtml(payload.fullName);
  const safeTourName = escapeHtml(payload.tournamentName);
  const safeSchedule = escapeHtml(payload.scheduleText);
  const safeLocation = escapeHtml(payload.location);
  const safePosition = escapeHtml(payload.position);
  const jerseyDisplay =
    payload.jerseyNumber !== null && payload.jerseyNumber !== undefined
      ? `#${escapeHtml(payload.jerseyNumber)}`
      : 'Cập nhật sau';
  const safeNote = (payload.gatheringNote || '').trim()
    ? escapeHtml(payload.gatheringNote!.trim()).replace(/\n/g, '<br/>')
    : '';

  let subject: string;
  let html: string;

  if (payload.templateType === 'PRACTICE' || payload.templateType === 'MATCH_DAY') {
    ({ subject, html } = buildTournamentAlertEmail({ ...payload, templateType: payload.templateType, teamName: payload.teamName || "DVA WOMEN'S", note: payload.gatheringNote }));
  } else if (payload.decision === 'SELECTED') {
    subject = `[DVA Volleyball Club] 🎉 Chúc mừng bạn góp mặt trong đội hình thi đấu — ${payload.tournamentName}`;
    const fee = Math.max(0, Math.round(Number(payload.feePerPlayer) || 0));
    const qrBlock =
      fee > 0
        ? (() => {
            const qr = buildTournamentCheckInVietQr(
              payload.tournamentSlug,
              payload.fullName,
              payload.phone,
              fee
            );
            return `
              <div style="margin-top: 20px; padding: 18px; background-color: #111827; border: 1px solid #1e293b; border-radius: 14px; text-align: center;">
                <div style="font-size: 13px; font-weight: 700; color: #facc15; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px;">
                  Lệ phí tham dự giải · VietQR MB Bank
                </div>
                <img src="${qr.vietqrUrl}" alt="VietQR DVA" width="220" height="220" style="border-radius: 12px; background: #ffffff; padding: 8px; display: inline-block;" />
                <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; text-align: left;">
                  <tr><td style="padding: 4px 0; color: #94a3b8;">Ngân hàng:</td><td style="padding: 4px 0; color: #ffffff; font-weight: 700;">MB Bank — ${VIETQR_ACCOUNT_NO}</td></tr>
                  <tr><td style="padding: 4px 0; color: #94a3b8;">Chủ tài khoản:</td><td style="padding: 4px 0; color: #ffffff; font-weight: 700;">${VIETQR_ACCOUNT_NAME}</td></tr>
                  <tr><td style="padding: 4px 0; color: #94a3b8;">Số tiền:</td><td style="padding: 4px 0; color: #facc15; font-weight: 700; font-family: monospace;">${fee.toLocaleString('vi-VN')} VNĐ</td></tr>
                  <tr><td style="padding: 4px 0; color: #94a3b8;">Nội dung CK:</td><td style="padding: 4px 0; color: #4ade80; font-weight: 700; font-family: monospace;">${escapeHtml(qr.transferContent)}</td></tr>
                </table>
              </div>
            `;
          })()
        : '';

    const noteBlock = safeNote
      ? `
        <div style="margin-top: 16px; padding: 14px 16px; background-color: #172554; border: 1px solid #1d4ed8; border-radius: 12px; font-size: 13px; color: #dbeafe; line-height: 1.6;">
          <strong style="color: #93c5fd; display: block; margin-bottom: 4px;">📌 Ghi chú tập trung từ Đội trưởng:</strong>
          ${safeNote}
        </div>
      `
      : '';

    const mapsLink = payload.mapsUrl
      ? `<a href="${escapeHtml(payload.mapsUrl)}" style="color: #38bdf8; text-decoration: underline;">(Xem bản đồ)</a>`
      : '';

    html = `
      <div style="font-family: Arial, Helvetica, sans-serif; background-color: #0b0f19; color: #f8fafc; padding: 28px 20px; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #1e293b;">
        <div style="text-align: center; padding-bottom: 16px; border-bottom: 1px solid #1e293b;">
          <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; color: #f97316; text-transform: uppercase;">DVA VOLLEYBALL CLUB · HANOI</div>
          <h2 style="margin: 8px 0 4px; color: #4ade80; font-size: 20px;">🎉 Chúc mừng bạn đã được chọn vào đội hình thi đấu!</h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 14px;">${safeTourName}</p>
        </div>

        <p style="font-size: 14px; line-height: 1.65; color: #e2e8f0; margin-top: 18px;">
          Chào <strong>${safeName}</strong>,<br/>
          Đội trưởng DVA Volleyball Club xin chúc mừng bạn đã chính thức có tên trong danh sách đội hình tham dự giải <strong>${safeTourName}</strong>.
        </p>

        <div style="margin-top: 14px; padding: 16px; background-color: #111827; border: 1px solid #1e293b; border-radius: 12px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr><td style="padding: 6px 0; color: #94a3b8; width: 130px;">Giải đấu:</td><td style="padding: 6px 0; color: #ffffff; font-weight: 700;">${safeTourName}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Thời gian:</td><td style="padding: 6px 0; color: #facc15; font-weight: 700; font-family: monospace;">${safeSchedule}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Địa điểm:</td><td style="padding: 6px 0; color: #ffffff;">${safeLocation} ${mapsLink}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Vị trí thi đấu:</td><td style="padding: 6px 0; color: #38bdf8; font-weight: 700;">${safePosition}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Số áo:</td><td style="padding: 6px 0; color: #facc15; font-weight: 700; font-family: monospace;">${jerseyDisplay}</td></tr>
          </table>
        </div>

        ${noteBlock}
        ${qrBlock}

        <p style="font-size: 13px; color: #94a3b8; line-height: 1.6; margin-top: 20px;">
          Nếu có bất kỳ thay đổi đột xuất nào về lịch cá nhân, vui lòng báo sớm cho Đội trưởng qua Zalo/Hotline <strong style="color: #f8fafc;">${escapeHtml(hotline)}</strong> để đội chủ động sắp xếp nhân sự.
        </p>

        <div style="margin-top: 22px; padding-top: 14px; border-top: 1px solid #1e293b; font-size: 12px; color: #64748b; text-align: center;">
          DVA Volleyball Club · Hanoi • Gửi từ hệ thống chính thức qua Resend
        </div>
      </div>
    `.trim();
  } else if (payload.decision === 'RESERVE') {
    subject = `[DVA Volleyball Club] ⏳ Thông báo danh sách Dự bị ưu tiên — ${payload.tournamentName}`;
    html = `
      <div style="font-family: Arial, Helvetica, sans-serif; background-color: #0b0f19; color: #f8fafc; padding: 28px 20px; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #1e293b;">
        <div style="text-align: center; padding-bottom: 16px; border-bottom: 1px solid #1e293b;">
          <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; color: #f97316; text-transform: uppercase;">DVA VOLLEYBALL CLUB · HANOI</div>
          <h2 style="margin: 8px 0 4px; color: #fbbf24; font-size: 19px;">⏳ Thông báo Danh sách Dự bị Ưu tiên</h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 14px;">${safeTourName}</p>
        </div>

        <p style="font-size: 14px; line-height: 1.65; color: #e2e8f0; margin-top: 18px;">
          Chào <strong>${safeName}</strong>,<br/>
          Cảm ơn bạn đã đăng ký tham dự giải <strong>${safeTourName}</strong> cùng DVA Volleyball Club.
        </p>
        <p style="font-size: 14px; line-height: 1.65; color: #cbd5e1;">
          Hiện tại bạn đang nằm trong <strong style="color: #fbbf24;">Danh sách Dự bị ưu tiên</strong> cho vị trí <strong>${safePosition}</strong>. Trong trường hợp đội hình chính có sự điều chỉnh hoặc có thành viên bận đột xuất, Đội trưởng sẽ liên hệ trực tiếp với bạn ngay để bổ sung vào đội hình thi đấu.
        </p>

        <div style="margin-top: 14px; padding: 14px 16px; background-color: #111827; border: 1px solid #1e293b; border-radius: 12px; font-size: 13px; color: #cbd5e1;">
          <strong>Thời gian dự kiến:</strong> ${safeSchedule}<br/>
          <strong>Địa điểm:</strong> ${safeLocation}
        </div>

        <p style="font-size: 13px; color: #94a3b8; line-height: 1.6; margin-top: 18px;">
          Trân trọng cảm ơn tinh thần sẵn sàng cống hiến của bạn. Hẹn gặp bạn trên sân tập cùng anh em DVA!
        </p>

        <div style="margin-top: 22px; padding-top: 14px; border-top: 1px solid #1e293b; font-size: 12px; color: #64748b; text-align: center;">
          DVA Volleyball Club · Hanoi • Hotline/Zalo: ${escapeHtml(hotline)}
        </div>
      </div>
    `.trim();
  } else {
    subject = `[DVA Volleyball Club] Cảm ơn bạn đã đăng ký tham dự — ${payload.tournamentName}`;
    html = `
      <div style="font-family: Arial, Helvetica, sans-serif; background-color: #0b0f19; color: #f8fafc; padding: 28px 20px; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #1e293b;">
        <div style="text-align: center; padding-bottom: 16px; border-bottom: 1px solid #1e293b;">
          <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; color: #f97316; text-transform: uppercase;">DVA VOLLEYBALL CLUB · HANOI</div>
          <h2 style="margin: 8px 0 4px; color: #38bdf8; font-size: 19px;">🏐 Cảm ơn bạn đã đăng ký cùng DVA</h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 14px;">${safeTourName}</p>
        </div>

        <p style="font-size: 14px; line-height: 1.65; color: #e2e8f0; margin-top: 18px;">
          Chào <strong>${safeName}</strong>,<br/>
          DVA Volleyball Club trân trọng cảm ơn bạn đã dành thời gian đăng ký tham dự giải <strong>${safeTourName}</strong> (vị trí <strong>${safePosition}</strong>).
        </p>
        <p style="font-size: 14px; line-height: 1.65; color: #cbd5e1;">
          Do số lượng suất đăng ký chính thức của Ban Tổ Chức và cơ cấu vị trí đội hình đợt này có giới hạn, chúng tôi rất tiếc chưa thể sắp xếp tên bạn vào danh sách thi đấu lần này.
        </p>
        <p style="font-size: 14px; line-height: 1.65; color: #cbd5e1;">
          CLB rất trân quý tinh thần nhiệt huyết của bạn và hẹn sớm được đồng hành cùng bạn trong các buổi sinh hoạt định kỳ cũng như các giải đấu tiếp theo của DVA!
        </p>

        <div style="margin-top: 22px; padding-top: 14px; border-top: 1px solid #1e293b; font-size: 12px; color: #64748b; text-align: center;">
          DVA Volleyball Club · Hanoi • Hotline/Zalo: ${escapeHtml(hotline)}
        </div>
      </div>
    `.trim();
  }

  try {
    const { data, error } = await client.emails.send({
      from: sender,
      to: recipientEmail,
      subject,
      html,
      replyTo: admin,
    });

    if (error) {
      console.warn(
        `[Resend Mailer Warning] Lỗi gửi email kết quả giải mời (${payload.decision}) tới ${recipientEmail}:`,
        error.message
      );
      return { sent: false, error: error.message };
    }

    console.log(
      `[Resend Mailer] ✅ Đã gửi email kết quả giải mời (${payload.decision}) tới ${recipientEmail} (ID: ${data?.id})`
    );
    return { sent: true, messageId: data?.id };
  } catch (err: any) {
    const msg = err?.message || 'Unknown Resend error';
    console.warn(`[Resend Mailer Warning] Ngoại lệ khi gửi email giải mời tới ${recipientEmail}:`, msg);
    return { sent: false, error: msg };
  }
}




