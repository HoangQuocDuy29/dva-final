import type {
  PracticeAttendanceStatus,
  PracticeAttendee,
  PracticeFocusArea,
  PracticePaymentStatus,
  PracticePosition,
  PracticeSession,
  PracticeSessionStatus,
} from '../../../../types';
import { normalizePracticeName } from '../../../../shared/practiceKey';
import { getFlagImageUrl } from '../../../../data/countries';

export const PRACTICE_POSITION_LABEL: Record<PracticePosition, string> = {
  OH: 'Chủ công (OH)', MB: 'Phụ công (MB)', OP: 'Đối chuyền (OP)', S: 'Chuyền hai (S)', L: 'Libero (L)', ALL_ROUND: 'Cơ bản / Tự do',
};
export const PRACTICE_POSITION_SHORT: Record<PracticePosition, string> = {
  OH: 'OH', MB: 'MB', OP: 'OP', S: 'S', L: 'L', ALL_ROUND: 'Tự do',
};
export const PRACTICE_PAYMENT_LABEL: Record<PracticePaymentStatus, string> = {
  UNPAID: 'Chưa đóng', PAID_TRANSFER: 'Đã CK', PAID_CASH: 'Tiền mặt', PAID_WALLET: 'Ví tháng',
};
export const PRACTICE_ATTENDANCE_LABEL: Record<PracticeAttendanceStatus, string> = {
  REGISTERED: 'Đã đăng ký', ATTENDED: 'Có mặt', WAITLIST: 'Dự bị', CANCELLED: 'Báo nghỉ', NO_SHOW: 'Vắng / Bùng',
};
export const PRACTICE_STATUS_LABEL: Record<PracticeSessionStatus, string> = {
  OPEN: 'Đang nhận người', CONFIRMED: 'Đã chốt lớp', COMPLETED: 'Đã hoàn thành', CANCELLED: 'Đã hủy',
};
export const PRACTICE_FOCUS_LABEL: Record<PracticeFocusArea, string> = {
  PASSING: 'Bước 1 & Phòng thủ', SETTING: 'Chuyền hai & Phát bóng', SPIKING: 'Đập bóng & Bật đà', SERVE_RECEIVE: 'Đỡ phát bóng', GENERAL: 'Kỹ thuật tổng hợp',
};

export type PracticeExportLang = 'vi' | 'en';
export interface PracticeExportOptions {
  lang?: PracticeExportLang;
  isFinalList?: boolean;
  cutoffTime?: string;
  cutoffDate?: string;
  avatarMap?: ReadonlyMap<string, string>;
  nationalityMap?: ReadonlyMap<string, string>;
}

// ============================================================================
// BILINGUAL DICTIONARY (VI / EN)
// ============================================================================

interface ExportLocale {
  weekdays: readonly string[];
  allRound: string;
  payment: Record<PracticePaymentStatus, string>;
  paymentText: Record<PracticePaymentStatus, string>;
  updatingTag: string;
  updatingStatusTag: string;
  timePrefix: string;
  venuePrefix: string;
  venueCanvasPrefix: string;
  feePrefix: string;
  perPlayer: string;
  rosterHeading: string;
  emptyText: string;
  emptyCanvas: string;
  attendedTag: string;
  cancelledTag: string;
  noShowTag: string;
  unpaidCancelled: string;
  unpaidNoShow: string;
  waitlistHeading: (n: number) => string;
  waitlistCanvasHeading: (n: number) => string;
  waitlistPrefix: string;
  standbyLabel: string;
  cancelledHeading: (n: number) => string;
  cancelledNameTag: (st: PracticeAttendanceStatus) => string;
  cols: { stt: string; name: string; pos: string; fee: (k: number) => string };
  finalBadge: (active: number) => string;
  readyBadge: (active: number, min: number) => string;
  missingBadge: (active: number, min: number, missing: number) => string;
  rosterSummaryLine: (s: SessionStats) => string;
  paidSummaryLine: (s: SessionStats) => string;
  finalFooterNotice: string;
  updatingFooterNotice: (t: string, d: string) => string;
  textSummaryLine: (fee: string, s: SessionStats) => string;
}

const LABELS: Record<PracticeExportLang, ExportLocale> = {
  vi: {
    weekdays: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], allRound: 'Tự do',
    payment: PRACTICE_PAYMENT_LABEL,
    paymentText: { UNPAID: '⏳ Chưa đóng', PAID_TRANSFER: '✅ Đã CK', PAID_CASH: '✅ Tiền mặt', PAID_WALLET: '💳 Ví tháng' },
    updatingTag: 'ĐANG CẬP NHẬT', updatingStatusTag: ' [ĐANG CẬP NHẬT]',
    timePrefix: 'Thời gian', venuePrefix: 'Sân', venueCanvasPrefix: 'Sân tập', feePrefix: 'Phí', perPlayer: '/người',
    rosterHeading: '📋 DANH SÁCH HỌC VIÊN:', emptyText: '  (Chưa có học viên đăng ký)', emptyCanvas: 'Chưa có học viên nào trong danh sách buổi tập này.',
    attendedTag: ' [Có mặt]', cancelledTag: ' (Báo nghỉ)', noShowTag: ' (Vắng)', unpaidCancelled: 'Đã báo nghỉ', unpaidNoShow: 'Vắng / Chưa đóng',
    waitlistHeading: (n) => `🕒 DANH SÁCH DỰ BỊ (${n}):`, waitlistCanvasHeading: (n) => `DANH SÁCH DỰ BỊ (WAITLIST · ${n})`, waitlistPrefix: 'DB', standbyLabel: 'Chờ suất',
    cancelledHeading: (n) => `🚫 Báo nghỉ / Vắng (${n}):`, cancelledNameTag: (st) => PRACTICE_ATTENDANCE_LABEL[st],
    cols: { stt: 'STT', name: 'HỌ VÀ TÊN', pos: 'VỊ TRÍ', fee: (k) => `PHÍ (${k}K)` },
    finalBadge: (a) => `FINAL LIST • ${a} NGƯỜI`, readyBadge: (a, m) => `${a} / ${m} · ĐỦ MỞ LỚP`, missingBadge: (a, m, miss) => `${a} / ${m} · THIẾU ${miss} NGƯỜI`,
    rosterSummaryLine: (s) => `Sĩ số hiện tại: ${s.activeCount}/${s.maxPlayers} (Tối thiểu ${s.minPlayers} mở lớp • ${s.activeCount < s.minPlayers ? `Thiếu ${s.missingCount} slot mở lớp, còn tối đa ${s.remainingSpots} slot` : `Đã đủ điều kiện mở lớp • Còn trống ${s.remainingSpots}/${s.maxPlayers} slot`})`,
    paidSummaryLine: (s) => `Đã đóng phí: ${s.paidCount}/${s.activeCount} (${s.paidPercent}%)`,
    finalFooterNotice: '✅ FINAL LIST — Danh sách chốt cuối cùng. Mọi người vui lòng đến sân trước 10–15 phút để khởi động!',
    updatingFooterNotice: (t, d) => `⏳ Danh sách vẫn đang được cập nhật đến ${t} ngày ${d}`,
    textSummaryLine: (fee, s) => `💰 Phí: ${fee}/người | Sĩ số: ${s.activeCount}/${s.maxPlayers} (Tối thiểu ${s.minPlayers} • ${s.isReady ? '✅ Đủ điều kiện mở lớp' : `⚠️ Còn thiếu ${s.missingCount} người`})`,
  },
  en: {
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], allRound: 'All-round',
    payment: { UNPAID: 'Unpaid', PAID_TRANSFER: 'Paid (Transfer)', PAID_CASH: 'Paid (Cash)', PAID_WALLET: 'Paid (Wallet)' },
    paymentText: { UNPAID: '⏳ Unpaid', PAID_TRANSFER: '✅ Paid (Transfer)', PAID_CASH: '✅ Paid (Cash)', PAID_WALLET: '💳 Paid (Wallet)' },
    updatingTag: 'UPDATING', updatingStatusTag: ' [UPDATING]',
    timePrefix: 'Time', venuePrefix: 'Venue', venueCanvasPrefix: 'Venue', feePrefix: 'Fee', perPlayer: '/player',
    rosterHeading: '📋 ROSTER:', emptyText: '  (No players registered yet)', emptyCanvas: 'No players registered for this session yet.',
    attendedTag: ' [Attended]', cancelledTag: ' (Cancelled)', noShowTag: ' (No-show)', unpaidCancelled: 'Cancelled', unpaidNoShow: 'No-show',
    waitlistHeading: (n) => `🕒 WAITLIST (${n}):`, waitlistCanvasHeading: (n) => `WAITLIST (${n}) — STANDBY`, waitlistPrefix: 'WL', standbyLabel: 'Standby',
    cancelledHeading: (n) => `🚫 Cancelled / No-show (${n}):`, cancelledNameTag: (st) => (st === 'NO_SHOW' ? 'No-show' : 'Cancelled'),
    cols: { stt: 'NO.', name: 'FULL NAME', pos: 'POSITION', fee: (k) => `FEE (${k}K)` },
    finalBadge: (a) => `FINAL LIST • ${a} PLAYERS`, readyBadge: (a, m) => `${a}/${m} • READY TO RUN`, missingBadge: (a, m, miss) => `${a}/${m} • ${miss} MORE NEEDED`,
    rosterSummaryLine: (s) => `Current Roster: ${s.activeCount}/${s.maxPlayers} (Min ${s.minPlayers} to run • ${s.activeCount < s.minPlayers ? `${s.missingCount} slot(s) needed to open, ${s.remainingSpots} spot(s) left` : `Confirmed to run • ${s.remainingSpots}/${s.maxPlayers} spot(s) left`})`,
    paidSummaryLine: (s) => `Fee Paid: ${s.paidCount}/${s.activeCount} (${s.paidPercent}%)`,
    finalFooterNotice: '✅ FINAL LIST — Confirmed final roster. Please arrive 10–15 mins early to warm up!',
    updatingFooterNotice: (t, d) => `⏳ Roster is still updating until ${t} on ${d}`,
    textSummaryLine: (fee, s) => `💰 Fee: ${fee}/player | Roster: ${s.activeCount}/${s.maxPlayers} (Min ${s.minPlayers} • ${s.isReady ? '✅ Ready to run' : `⚠️ ${s.missingCount} more needed`})`,
  },
};

// ============================================================================
// FORMATTERS & SESSION STATS
// ============================================================================

export const formatVnd = (amount: number) => `${Math.round(amount || 0).toLocaleString('vi-VN')}đ`;

function formatPracticeDate(dateStr: string, lang: PracticeExportLang): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${LABELS[lang].weekdays[new Date(y, m - 1, d).getDay()] ?? ''}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}
export const formatPracticeDateVi = (dateStr: string) => formatPracticeDate(dateStr, 'vi');
export const formatPracticeDateEn = (dateStr: string) => formatPracticeDate(dateStr, 'en');

export function formatDateDdMmYyyy(dateStr?: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function computeSessionStats(session: PracticeSession) {
  const activeAttendees: PracticeAttendee[] = [], waitlistAttendees: PracticeAttendee[] = [], cancelledAttendees: PracticeAttendee[] = [];
  const fee = Number(session.feePerPerson) || 0;
  let attendedCount = 0, paidCount = 0, collectedAmount = 0;

  for (const a of session.attendees || []) {
    if (a.attendanceStatus === 'REGISTERED' || a.attendanceStatus === 'ATTENDED') {
      activeAttendees.push(a);
      if (a.attendanceStatus === 'ATTENDED') attendedCount += 1;
    } else if (a.attendanceStatus === 'WAITLIST') waitlistAttendees.push(a);
    else cancelledAttendees.push(a);

    if (a.paymentStatus === 'PAID_WALLET') { paidCount += 1; collectedAmount += a.walletChargedAmount > 0 ? a.walletChargedAmount : fee; }
    else if (a.paymentStatus === 'PAID_TRANSFER' || a.paymentStatus === 'PAID_CASH') { paidCount += 1; collectedAmount += fee; }
  }

  const activeCount = activeAttendees.length;
  const minPlayers = Math.max(1, Number(session.minPlayers) || 10);
  const maxPlayers = Math.max(minPlayers, Number(session.maxPlayers) || 14);
  return {
    activeAttendees, waitlistAttendees, cancelledAttendees, activeCount, waitlistCount: waitlistAttendees.length,
    attendedCount, paidCount, collectedAmount, expectedAmount: activeCount * fee, minPlayers, maxPlayers,
    isReady: activeCount >= minPlayers, missingCount: Math.max(0, minPlayers - activeCount),
    remainingSpots: Math.max(0, maxPlayers - activeCount), paidPercent: activeCount > 0 ? Math.round((paidCount / activeCount) * 100) : 0,
  };
}
export type SessionStats = ReturnType<typeof computeSessionStats>;

const getPosLabel = (pos: PracticePosition, loc: ExportLocale) => (pos === 'ALL_ROUND' ? loc.allRound : PRACTICE_POSITION_SHORT[pos] || pos);

function buildFooterNotice(session: PracticeSession, loc: ExportLocale, options?: PracticeExportOptions): string {
  if (options?.isFinalList) return loc.finalFooterNotice;
  const time = (options?.cutoffTime || '15:00').trim() || '15:00';
  const fallback = formatDateDdMmYyyy(session.date);
  return loc.updatingFooterNotice(time, (options?.cutoffDate || fallback).trim() || fallback);
}

export function formatPracticeRosterZaloText(session: PracticeSession, options?: PracticeExportOptions): string {
  const lang: PracticeExportLang = options?.lang === 'en' ? 'en' : 'vi';
  const loc = LABELS[lang];
  const stats = computeSessionStats(session);
  const lines = [
    `🏐 DVA BASIC PRACTICE — ${session.title.toUpperCase()}${options?.isFinalList ? ' [FINAL LIST]' : loc.updatingStatusTag}`,
    `📅 ${loc.timePrefix}: ${formatPracticeDate(session.date, lang)} | ${session.timeSlot}`,
    `📍 ${loc.venuePrefix}: ${session.courtName}`,
    ...(session.coachName?.trim() ? [`👨‍🏫 Support: ${session.coachName.trim()}`] : []),
    loc.textSummaryLine(formatVnd(session.feePerPerson), stats), '', loc.rosterHeading,
    ...(stats.activeAttendees.length === 0 ? [loc.emptyText] : stats.activeAttendees.map((att, i) =>
      `${i + 1}. ${att.fullName} (${getPosLabel(att.desiredPosition, loc)}) — ${loc.paymentText[att.paymentStatus]}${att.attendanceStatus === 'ATTENDED' ? loc.attendedTag : ''}`
    )),
  ];
  if (stats.waitlistAttendees.length > 0) {
    lines.push('', loc.waitlistHeading(stats.waitlistAttendees.length), ...stats.waitlistAttendees.map((att, i) => `${loc.waitlistPrefix}${i + 1}. ${att.fullName} (${getPosLabel(att.desiredPosition, loc)})`));
  }
  if (stats.cancelledAttendees.length > 0) {
    lines.push('', `${loc.cancelledHeading(stats.cancelledAttendees.length)} ${stats.cancelledAttendees.map((a) => `${a.fullName} (${loc.cancelledNameTag(a.attendanceStatus)})`).join(', ')}`);
  }
  lines.push('', `📊 ${loc.rosterSummaryLine(stats)}`, `💳 ${loc.paidSummaryLine(stats)}`, buildFooterNotice(session, loc, options));
  return lines.join('\n');
}

// ============================================================================
// CANVAS 2D REUSABLE PRIMITIVES & SAFE IMAGE LOADER
// ============================================================================

const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
interface PillStyle { bg: string; border: string | CanvasGradient; text: string; lw?: number }

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string, maxW?: number) {
  ctx.fillStyle = color; ctx.font = `${font} ${FONT}`;
  let out = text;
  if (maxW !== undefined && ctx.measureText(out).width > maxW) {
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
    out = `${out}…`;
  }
  ctx.fillText(out, x, y);
}

function drawAmbientGlow(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(11, 13, 18, 0)');
  ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

function drawGlassCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, header?: { h: number; fill: string }) {
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'; ctx.fill();
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.07)'); sheen.addColorStop(1, 'rgba(255, 255, 255, 0.01)');
  ctx.fillStyle = sheen; ctx.fill();
  const border = ctx.createLinearGradient(x, y, x, y + h);
  border.addColorStop(0, 'rgba(255, 255, 255, 0.28)'); border.addColorStop(1, 'rgba(255, 255, 255, 0.07)');
  ctx.strokeStyle = border; ctx.lineWidth = 1.5; ctx.stroke();
  if (header) {
    ctx.save(); drawRoundedRect(ctx, x, y, w, h, 16); ctx.clip();
    ctx.fillStyle = header.fill; ctx.fillRect(x, y, w, header.h); ctx.restore();
  }
}

function drawPillBadge(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, style: PillStyle, opts: { h?: number; minW?: number; padX?: number; font?: string; dy?: number } = {}) {
  const { h = 24, minW = 0, padX = 11, font = '700 12px', dy = 16 } = opts;
  ctx.font = `${font} ${FONT}`;
  const w = Math.max(minW, ctx.measureText(text).width + padX * 2);
  drawRoundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = style.bg; ctx.fill();
  ctx.strokeStyle = style.border; ctx.lineWidth = style.lw ?? 1; ctx.stroke();
  ctx.fillStyle = style.text; ctx.fillText(text, x + padX, y + dy);
}

function drawDivider(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color = 'rgba(255, 255, 255, 0.07)') {
  ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
}

function loadImageSafe(rawUrl: string): Promise<HTMLImageElement | null> {
  const url = rawUrl.trim();
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 4000);
    const done = (v: HTMLImageElement | null) => { clearTimeout(timer); resolve(v); };
    img.onload = () => done(img.naturalWidth > 0 ? img : null);
    img.onerror = () => done(null);
    img.src = /^https?:\/\//i.test(url) ? `${url}${url.includes('?') ? '&' : '?'}cors=1` : url;
  });
}

function drawCircularAvatar(ctx: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, r: number) {
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'; ctx.lineWidth = 1; ctx.stroke();
}

function drawFlagBadge(ctx: CanvasRenderingContext2D, code: string, img: HTMLImageElement | undefined, x: number, y: number, w = 24, h = 16) {
  ctx.save(); drawRoundedRect(ctx, x, y, w, h, 3); ctx.clip();
  if (img) ctx.drawImage(img, x, y, w, h);
  else {
    ctx.fillStyle = '#1E293B'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#E2E8F0'; ctx.font = `800 9px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(code.slice(0, 3), x + w / 2, y + 11.2); ctx.textAlign = 'left';
  }
  ctx.restore();
  drawRoundedRect(ctx, x, y, w, h, 3); ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)'; ctx.lineWidth = 0.8; ctx.stroke();
}

function getPaymentPill(att: PracticeAttendee, isCancelled: boolean, loc: ExportLocale): { text: string; style: PillStyle } {
  if (isCancelled && att.paymentStatus === 'UNPAID') {
    return { text: att.attendanceStatus === 'NO_SHOW' ? loc.unpaidNoShow : loc.unpaidCancelled, style: { bg: 'rgba(100, 116, 139, 0.16)', border: 'rgba(100, 116, 139, 0.35)', text: '#94A3B8' } };
  }
  const text = loc.payment[att.paymentStatus] || att.paymentStatus;
  if (att.paymentStatus === 'PAID_TRANSFER' || att.paymentStatus === 'PAID_CASH') return { text, style: { bg: 'rgba(16, 185, 129, 0.16)', border: 'rgba(52, 211, 153, 0.45)', text: '#6EE7B7' } };
  if (att.paymentStatus === 'PAID_WALLET') return { text, style: { bg: 'rgba(168, 85, 247, 0.18)', border: 'rgba(192, 132, 252, 0.5)', text: '#E9D5FF' } };
  return { text, style: { bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(251, 191, 36, 0.4)', text: '#FCD34D' } };
}

export async function renderPracticeRosterToClipboardPng(
  session: PracticeSession,
  options?: PracticeExportOptions
): Promise<{ mode: 'clipboard' | 'download'; filename: string }> {
  const lang: PracticeExportLang = options?.lang === 'en' ? 'en' : 'vi';
  const loc = LABELS[lang];
  const stats = computeSessionStats(session);
  const isFinal = Boolean(options?.isFinalList);
  const rows = [...stats.activeAttendees, ...stats.cancelledAttendees];
  const waitlist = stats.waitlistAttendees;
  const allDisplayed = [...rows, ...waitlist];
  const resolveFlag = (att: { fullName: string; nationality?: string | null }) =>
    att.nationality?.trim().toUpperCase() || options?.nationalityMap?.get(normalizePracticeName(att.fullName)) || null;

  const loadedAvatars = new Map<string, HTMLImageElement>(), loadedFlags = new Map<string, HTMLImageElement>();
  const avatarEntries = options?.avatarMap?.size
    ? allDisplayed.map((r) => [r.id, options.avatarMap!.get(normalizePracticeName(r.fullName))] as const).filter((x): x is readonly [string, string] => Boolean(x[1]))
    : [];
  const flagCodes = Array.from(new Set(allDisplayed.map(resolveFlag).filter((c): c is string => Boolean(c))));
  const [avtRes, flgRes] = await Promise.all([
    Promise.allSettled(avatarEntries.map(async ([id, url]) => [id, await loadImageSafe(url)] as const)),
    Promise.allSettled(flagCodes.map(async (code) => [code, await loadImageSafe(getFlagImageUrl(code) || '')] as const)),
  ]);
  for (const r of avtRes) if (r.status === 'fulfilled' && r.value[1]) loadedAvatars.set(r.value[0], r.value[1]);
  for (const r of flgRes) if (r.status === 'fulfilled' && r.value[1]) loadedFlags.set(r.value[0], r.value[1]);

  const width = 940, padX = 32, headerH = 166, tableHeaderH = 44, rowH = 46, wlRowH = 42, tableW = width - padX * 2;
  const minRows = Math.max(rows.length, 1);
  const wlSectionH = waitlist.length > 0 ? 52 + waitlist.length * wlRowH : 0;
  const height = headerH + tableHeaderH + minRows * rowH + wlSectionH + 122;

  const canvas = document.createElement('canvas');
  canvas.width = width * 2; canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
  ctx.scale(2, 2);

  // Background + ambient glow + top gradient & accent bar
  ctx.fillStyle = '#0B0D12'; ctx.fillRect(0, 0, width, height);
  drawAmbientGlow(ctx, width * 0.16, headerH + 80, 340, 'rgba(225, 29, 72, 0.22)');
  drawAmbientGlow(ctx, width * 0.84, headerH + (tableHeaderH + minRows * rowH) * 0.5, 360, 'rgba(249, 115, 22, 0.16)');
  drawAmbientGlow(ctx, width * 0.34, height - 60, 320, 'rgba(139, 92, 246, 0.14)');
  const topGrad = ctx.createLinearGradient(0, 0, width, headerH);
  topGrad.addColorStop(0, 'rgba(225, 29, 72, 0.22)'); topGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.16)'); topGrad.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
  ctx.fillStyle = topGrad; ctx.fillRect(0, 0, width, headerH);
  const accent = ctx.createLinearGradient(0, 0, width, 0);
  accent.addColorStop(0, '#E11D48'); accent.addColorStop(0.5, '#F97316'); accent.addColorStop(1, '#F59E0B');
  ctx.fillStyle = accent; ctx.fillRect(0, 0, width, 5);

  // Header brand + status pills + title + metadata + progress bar
  drawText(ctx, 'DVA VOLLEYBALL CLUB · BASIC PRACTICE ROSTER', padX, 34, '700 12px', '#FB923C');
  const badgeText = isFinal ? loc.finalBadge(stats.activeCount) : stats.isReady ? loc.readyBadge(stats.activeCount, stats.minPlayers) : loc.missingBadge(stats.activeCount, stats.minPlayers, stats.missingCount);
  ctx.font = `700 13px ${FONT}`;
  const badgeW = ctx.measureText(badgeText).width + 28, badgeX = width - padX - badgeW;
  const fg = isFinal ? ctx.createLinearGradient(badgeX, 20, badgeX + badgeW, 50) : null;
  if (fg) { fg.addColorStop(0, '#FBBF24'); fg.addColorStop(1, '#34D399'); }
  drawPillBadge(ctx, badgeX, 20, badgeText, {
    bg: isFinal ? 'rgba(16, 185, 129, 0.24)' : stats.isReady ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.22)',
    border: fg ?? (stats.isReady ? 'rgba(52, 211, 153, 0.7)' : 'rgba(251, 191, 36, 0.7)'),
    text: isFinal ? '#FEF08A' : stats.isReady ? '#6EE7B7' : '#FCD34D', lw: isFinal ? 1.6 : 1.2,
  }, { h: 30, padX: 14, font: '700 13px', dy: 20 });

  let rightW = badgeW;
  if (!isFinal) {
    ctx.font = `800 11.5px ${FONT}`;
    const subW = ctx.measureText(loc.updatingTag).width + 22;
    drawPillBadge(ctx, badgeX - subW - 8, 21, loc.updatingTag, { bg: 'rgba(245, 158, 11, 0.22)', border: 'rgba(251, 191, 36, 0.75)', text: '#FDE68A', lw: 1.2 }, { h: 28, padX: 11, font: '800 11.5px', dy: 18 });
    rightW += subW + 8;
  }

  drawText(ctx, session.title, padX, 72, '800 24px', '#FFFFFF', tableW - rightW - 16);
  drawText(ctx, `${loc.timePrefix}: ${formatPracticeDate(session.date, lang)}  •  ${session.timeSlot}  •  ${loc.feePrefix}: ${formatVnd(session.feePerPerson)}${loc.perPlayer}`, padX, 102, '600 14px', '#CBD5E1', tableW);
  drawText(ctx, `${loc.venueCanvasPrefix}: ${session.courtName}${session.coachName?.trim() ? `  •  Support: ${session.coachName.trim()}` : ''}`, padX, 128, '500 13.5px', '#94A3B8', tableW);
  drawRoundedRect(ctx, padX, 144, tableW, 8, 4); ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'; ctx.fill();
  const fillRatio = Math.min(1, stats.activeCount / stats.minPlayers);
  if (fillRatio > 0) { drawRoundedRect(ctx, padX, 144, Math.max(10, tableW * fillRatio), 8, 4); ctx.fillStyle = stats.isReady ? '#10B981' : '#F97316'; ctx.fill(); }

  // Main Roster Table
  const tableTotalH = tableHeaderH + minRows * rowH;
  const cols = { stt: padX + 16, avt: padX + 58, flag: padX + 104, name: padX + 148, pos: padX + 498, pay: padX + 668 };
  drawGlassCard(ctx, padX, headerH, tableW, tableTotalH, { h: tableHeaderH, fill: 'rgba(255, 255, 255, 0.055)' });
  drawDivider(ctx, padX, padX + tableW, headerH + tableHeaderH, 'rgba(255, 255, 255, 0.12)');
  const hY = headerH + 27;
  drawText(ctx, loc.cols.stt, cols.stt, hY, '700 12px', '#CBD5E1');
  drawText(ctx, 'AVT', cols.avt + 3, hY, '700 12px', '#CBD5E1');
  drawText(ctx, 'FLAG', cols.flag, hY, '700 12px', '#CBD5E1');
  drawText(ctx, loc.cols.name, cols.name, hY, '700 12px', '#CBD5E1');
  drawText(ctx, loc.cols.pos, cols.pos, hY, '700 12px', '#CBD5E1');
  drawText(ctx, loc.cols.fee(Math.round((session.feePerPerson || 70000) / 1000)), cols.pay, hY, '700 12px', '#CBD5E1');

  const drawRowMedia = (att: PracticeAttendee, y: number, h: number, r: number) => {
    const avt = loadedAvatars.get(att.id); if (avt) drawCircularAvatar(ctx, avt, cols.avt + 16, y + h / 2, r);
    const code = resolveFlag(att); if (code) drawFlagBadge(ctx, code, loadedFlags.get(code), cols.flag + 3, y + (h - 16) / 2);
  };

  if (rows.length === 0) {
    drawText(ctx, loc.emptyCanvas, cols.name, headerH + tableHeaderH + 28, '500 14px', '#64748B');
  } else {
    let activeOrder = 0;
    rows.forEach((att, idx) => {
      const y = headerH + tableHeaderH + idx * rowH, isCancelled = att.attendanceStatus === 'CANCELLED' || att.attendanceStatus === 'NO_SHOW';
      if (!isCancelled) activeOrder += 1;
      if (idx % 2 === 1) { ctx.fillStyle = 'rgba(255, 255, 255, 0.025)'; ctx.fillRect(padX + 1, y, tableW - 2, rowH); }
      if (idx > 0) drawDivider(ctx, padX, padX + tableW, y);
      const midY = y + 28;
      drawText(ctx, isCancelled ? '—' : String(activeOrder).padStart(2, '0'), cols.stt, midY, '700 13px', isCancelled ? '#64748B' : '#F8FAFC');
      drawRowMedia(att, y, rowH, 16);
      const suffix = att.attendanceStatus === 'ATTENDED' ? ' ✓' : att.attendanceStatus === 'CANCELLED' ? loc.cancelledTag : att.attendanceStatus === 'NO_SHOW' ? loc.noShowTag : '';
      drawText(ctx, `${att.fullName}${suffix}`, cols.name, midY, '600 14.5px', isCancelled ? '#64748B' : '#FFFFFF', 336);
      drawPillBadge(ctx, cols.pos, y + 11, getPosLabel(att.desiredPosition, loc), isCancelled ? { bg: 'rgba(100, 116, 139, 0.16)', border: 'rgba(100, 116, 139, 0.35)', text: '#94A3B8' } : { bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.4)', text: '#7DD3FC' }, { minW: 66 });
      const pay = getPaymentPill(att, isCancelled, loc);
      drawPillBadge(ctx, cols.pay, y + 11, pay.text, pay.style, { minW: 108, padX: 12 });
    });
  }

  // Waitlist Section
  let afterY = headerH + tableTotalH;
  if (waitlist.length > 0) {
    const wlY = afterY + 14, wlBoxH = 38 + waitlist.length * wlRowH;
    drawGlassCard(ctx, padX, wlY, tableW, wlBoxH, { h: 38, fill: 'rgba(245, 158, 11, 0.08)' });
    drawText(ctx, loc.waitlistCanvasHeading(waitlist.length), padX + 18, wlY + 24, '800 11.5px', '#FCD34D');
    waitlist.forEach((att, idx) => {
      const y = wlY + 38 + idx * wlRowH, midY = y + 26;
      drawDivider(ctx, padX, padX + tableW, y);
      drawText(ctx, `${loc.waitlistPrefix}${idx + 1}`, cols.stt, midY, '800 12px', '#FBBF24');
      drawRowMedia(att, y, wlRowH, 15);
      drawText(ctx, att.fullName, cols.name, midY, '600 14px', '#E2E8F0', 336);
      drawPillBadge(ctx, cols.pos, y + 10, getPosLabel(att.desiredPosition, loc), { bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(251, 191, 36, 0.4)', text: '#FDE68A' }, { h: 22, minW: 66, padX: 10, font: '700 11.5px', dy: 15 });
      drawText(ctx, loc.standbyLabel, cols.pay, midY, '600 12px', '#94A3B8');
    });
    afterY = wlY + wlBoxH;
  }

  // Compact Footer Summary Card
  const footerY = afterY + 16;
  drawGlassCard(ctx, padX, footerY, tableW, 80);
  drawText(ctx, loc.rosterSummaryLine(stats), padX + 18, footerY + 24, '700 13.5px', '#F1F5F9', tableW - 36);
  drawText(ctx, loc.paidSummaryLine(stats), padX + 18, footerY + 44, '600 12.5px', '#94A3B8', tableW - 36);
  drawText(ctx, buildFooterNotice(session, loc, options), padX + 18, footerY + 67, '700 12.5px', isFinal ? '#6EE7B7' : '#FCD34D', tableW - 36);

  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không thể xuất ảnh PNG.'))), 'image/png'));
  const filename = `dva-practice-${(session.date || 'roster').replace(/[^0-9-]/g, '')}.png`;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return { mode: 'clipboard', filename };
    }
  } catch { /* fallback to download */ }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { mode: 'download', filename };
}
