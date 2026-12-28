export const BOOKING_VENUE_ADDRESS = '155 Trường Chinh, Thanh Xuân, Hà Nội';
export const BOOKING_VENUE_MAPS_URL = 'https://maps.app.goo.gl/hkqofjzojcUoE39M7';
export const BOOKING_VENUE_GATE_IMAGE =
  'https://res.cloudinary.com/dsezvx7xf/image/upload/v1793177550/4855e108-747c-4517-8f29-eb130796805b.png';
export const BOOKING_VENUE_MAP_IMAGE =
  'https://res.cloudinary.com/dsezvx7xf/image/upload/v1792751386/dcf3e900-0bc9-4d37-9bce-045b3f7df0f3.png';

export const BOOKING_VIETQR_BANK_ID = 'MB';
export const BOOKING_VIETQR_ACCOUNT_NO = '0002090671521';
export const BOOKING_VIETQR_ACCOUNT_NAME = 'HOANG QUOC DUY';

export interface BookingApprovedEmailAddons {
  mineralWaterBottles?: number;
  mikasaBallCrate?: boolean;
  certifiedReferee?: boolean;
}

export interface BookingApprovedEmailInput {
  bookingCode: string;
  customerName: string;
  customerPhone?: string;
  recipientEmail?: string;
  courtName: string;
  subCourt?: string | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
  totalHours: number;
  addons?: BookingApprovedEmailAddons | null;
  totalPrice: number;
  isPaid: boolean;
  customNote?: string;
  courtAddress?: string;
  mapsUrl?: string;
}

const esc = (v: unknown): string =>
  v == null
    ? ''
    : String(v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const formatDate = (raw: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((raw || '').trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : raw || '—';
};

const computeCheckIn = (start?: string): string => {
  const m = /^(\d{1,2}):(\d{2})$/.exec((start || '').trim());
  if (!m) return 'Trước 15p / 15m prior';
  const total = (parseInt(m[1], 10) * 60 + parseInt(m[2], 10) - 15 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export function formatBookingAddonsSummary(addons?: BookingApprovedEmailAddons | null): string {
  if (!addons) return '';
  return [
    (addons.mineralWaterBottles ?? 0) > 0 && `${addons.mineralWaterBottles} nước khoáng / Water bottles`,
    addons.mikasaBallCrate && 'Xe bóng Mikasa / Mikasa Ball Crate',
    addons.certifiedReferee && 'Trọng tài / Certified Referee',
  ]
    .filter(Boolean)
    .join(' • ');
}

export function buildBookingApprovedVietQrUrl(amount: number, bookingCode: string): string {
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const memo = (bookingCode || 'DVA BOOKING').trim();
  return `https://img.vietqr.io/image/${BOOKING_VIETQR_BANK_ID}-${BOOKING_VIETQR_ACCOUNT_NO}-compact2.png?amount=${safeAmount}&addInfo=${encodeURIComponent(memo)}&accountName=${encodeURIComponent(BOOKING_VIETQR_ACCOUNT_NAME)}`;
}

const renderRow = (vi: string, en: string, valHtml: string, style = 'font-weight:700;color:#f8fafc;', last = false) =>
  `<tr><td style="padding:8px 0;${last ? '' : 'border-bottom:1px solid #1e293b;'}font-size:13px;color:#94a3b8;">${vi}<br/><span style="font-size:11px;color:#64748b;font-style:italic;">${en}</span></td><td style="padding:8px 0;${last ? '' : 'border-bottom:1px solid #1e293b;'}font-size:13px;text-align:right;${style}">${valHtml}</td></tr>`;

const renderVenuePhoto = (url: string, alt: string, vi: string, en: string, topMargin = 12) =>
  `<div style="margin:${topMargin}px 0 0;background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px;text-align:center;"><a href="${url}" target="_blank" rel="noopener" style="display:block;text-decoration:none;"><img src="${url}" alt="${esc(alt)}" style="max-width:100%;height:auto;display:block;margin:0 auto;border-radius:8px;border:0;"/></a><p style="font-size:12.5px;color:#cbd5e1;margin:10px 0 2px;font-weight:700;">${vi}</p><p style="font-size:11.5px;color:#94a3b8;margin:0;font-style:italic;">${en}</p></div>`;

export function buildBookingApprovedEmail(input: BookingApprovedEmailInput): { subject: string; html: string } {
  const code = (input.bookingCode || 'DVA-BOOKING').trim();
  const subject = `[DVA Volleyball] Lịch đặt sân đã được duyệt — ${code} | Court Booking Confirmed`;
  const courtLabel = input.subCourt ? `${input.courtName} — ${input.subCourt}` : input.courtName || 'BTL Thong Tin court';
  const addons = formatBookingAddonsSummary(input.addons);
  const amount = Math.max(0, Math.round(Number(input.totalPrice) || 0));
  const priceText = `${amount.toLocaleString('vi-VN')} đ`;
  const address = (input.courtAddress || '').trim() || BOOKING_VENUE_ADDRESS;
  const mapsUrl = (input.mapsUrl || '').trim() || BOOKING_VENUE_MAPS_URL;
  const note = (input.customNote || '').trim();

  const badgeHtml = input.isPaid
    ? `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.45);color:#6ee7b7;font-size:11.5px;font-weight:800;">✓ ĐÃ THANH TOÁN / PAID</span>`
    : `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(245,158,11,0.16);border:1px solid rgba(251,191,36,0.45);color:#fcd34d;font-size:11.5px;font-weight:800;">⏳ CHỜ THANH TOÁN / PAYMENT REQUIRED</span>`;

  const summaryRows = [
    renderRow('Mã đặt sân', 'Booking Code', esc(code), 'font-weight:800;color:#38bdf8;font-family:monospace;'),
    renderRow(
      'Khách hàng',
      'Customer',
      `${esc(input.customerName)}${input.customerPhone ? `<br/><span style="font-size:11.5px;color:#94a3b8;font-family:monospace;">${esc(input.customerPhone)}</span>` : ''}`
    ),
    renderRow('Sân đặt', 'Court', esc(courtLabel), 'font-weight:800;color:#fb923c;'),
    renderRow('Ngày đặt', 'Booking Date', esc(formatDate(input.bookingDate)), 'font-weight:700;color:#f8fafc;font-family:monospace;'),
    renderRow(
      'Khung giờ & Thời lượng',
      'Time Slot & Duration',
      `${esc(`${input.startTime} - ${input.endTime} (${input.totalHours}h)`)}<br/><span style="font-size:11px;color:#94a3b8;font-weight:600;">Check-in: ${esc(computeCheckIn(input.startTime))} (trước 15p / 15m prior)</span>`,
      'font-weight:800;color:#38bdf8;font-family:monospace;'
    ),
    addons ? renderRow('Dịch vụ đi kèm', 'Add-ons', esc(addons), 'font-size:12.5px;font-weight:600;color:#e2e8f0;') : '',
    renderRow('Tổng tiền', 'Total Amount', esc(priceText), 'font-size:16px;font-weight:800;color:#4ade80;font-family:monospace;'),
    renderRow('Trạng thái thanh toán', 'Payment Status', badgeHtml, '', true),
  ].join('');

  const qrRows = [
    ['Ngân hàng / Bank', 'MB Bank (Quân Đội)', 'color:#f8fafc;font-weight:700;'],
    ['Số tài khoản / Account No.', BOOKING_VIETQR_ACCOUNT_NO, 'color:#38bdf8;font-weight:800;font-family:monospace;'],
    ['Chủ tài khoản / Beneficiary', BOOKING_VIETQR_ACCOUNT_NAME, 'color:#f8fafc;font-weight:700;'],
    ['Số tiền / Amount', esc(priceText), 'color:#4ade80;font-weight:800;font-family:monospace;'],
    ['Nội dung CK / Transfer Memo', esc(code), 'color:#facc15;font-weight:800;font-family:monospace;'],
  ]
    .map(
      ([k, v, st], idx, arr) =>
        `<tr><td style="padding:6px 0;${idx < arr.length - 1 ? 'border-bottom:1px solid #1e293b;' : ''}font-size:12.5px;color:#94a3b8;">${k}</td><td style="padding:6px 0;${idx < arr.length - 1 ? 'border-bottom:1px solid #1e293b;' : ''}font-size:13px;text-align:right;${st}">${v}</td></tr>`
    )
    .join('');

  const vietQrHtml = input.isPaid
    ? ''
    : `<div style="background:#0f172a;border:1px solid rgba(249,115,22,0.35);border-radius:14px;padding:20px;margin-bottom:22px;text-align:center;">
        <div style="font-size:13px;font-weight:800;letter-spacing:0.8px;color:#fb923c;">💳 THANH TOÁN CHUYỂN KHOẢN VIETQR</div>
        <div style="font-size:12px;color:#94a3b8;margin:4px 0 12px;font-style:italic;">INSTANT VIETQR BANK TRANSFER</div>
        <p style="margin:0 auto 14px;max-width:500px;font-size:13px;line-height:1.55;color:#cbd5e1;">Quét mã QR bằng ứng dụng ngân hàng để tự động điền đúng số tiền và nội dung chuyển khoản.<br/><span style="font-size:12px;color:#94a3b8;font-style:italic;">Scan with any banking app to auto-fill exact amount and booking reference.</span></p>
        <div style="margin:8px auto 14px;display:inline-block;background:#ffffff;padding:10px;border-radius:12px;"><img src="${esc(buildBookingApprovedVietQrUrl(amount, code))}" alt="VietQR ${esc(code)}" style="width:230px;max-width:100%;height:auto;display:block;border:0;"/></div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px 16px;margin:0 auto;max-width:500px;text-align:left;">${qrRows}</table>
      </div>`;

  const noteHtml = note
    ? `<div style="background:rgba(249,115,22,0.1);border-left:4px solid #f97316;border-radius:10px;padding:14px 18px;margin-bottom:22px;"><div style="font-size:12px;font-weight:800;color:#fdba74;margin-bottom:6px;">📝 GHI CHÚ TỪ BAN QUẢN LÝ / MANAGEMENT NOTE</div><p style="margin:0;font-size:13.5px;line-height:1.6;color:#fff7ed;">${esc(note).replace(/\r?\n/g, '<br/>')}</p></div>`
    : '';

  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0f19;padding:28px 14px;"><tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;">
      <tr><td style="background:linear-gradient(135deg,#b91c1c 0%,#ea580c 55%,#f97316 100%);padding:26px 24px;text-align:center;">
        <div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#ffedd5;margin-bottom:6px;">DVA VOLLEYBALL CLUB · HANOI</div>
        <h1 style="margin:0;font-size:21px;font-weight:900;color:#ffffff;">LỊCH ĐẶT SÂN ĐÃ ĐƯỢC DUYỆT</h1>
        <div style="font-size:12.5px;font-weight:700;color:#fed7aa;margin-top:4px;">COURT BOOKING CONFIRMED</div>
        <div style="margin-top:12px;"><span style="display:inline-block;background:rgba(11,15,25,0.45);padding:6px 16px;border-radius:999px;border:1px solid rgba(255,255,255,0.28);font-family:monospace;font-size:12.5px;color:#ffffff;font-weight:700;">${esc(code)}</span></div>
      </td></tr>
      <tr><td style="padding:26px 24px;">
        <p style="margin:0 0 10px;font-size:15px;color:#f8fafc;">Xin chào / Dear <strong>${esc(input.customerName)}</strong>,</p>
        <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#cbd5e1;">Ban Quản Lý <strong style="color:#fb923c;">DVA Volleyball Club</strong> thông báo lịch đặt sân của bạn đã được xác nhận duyệt chính thức. Dưới đây là thông tin chi tiết ca sân và hướng dẫn di chuyển đến sân:</p>
        <p style="margin:0 0 22px;font-size:13px;line-height:1.6;color:#94a3b8;font-style:italic;"><strong style="color:#fb923c;">DVA Volleyball Club</strong> Management is pleased to confirm that your court reservation has been approved. Please review your booking summary and venue guide below:</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:16px 18px;margin-bottom:22px;">${summaryRows}</table>
        ${noteHtml}${vietQrHtml}
        <div style="background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:20px;margin-bottom:22px;">
          <h3 style="margin:0 0 4px;font-size:15px;font-weight:800;color:#f8fafc;">📍 HƯỚNG DẪN ĐƯỜNG ĐẾN SÂN (VENUE GUIDE)</h3>
          <div style="font-size:12px;color:#94a3b8;margin-bottom:12px;font-style:italic;">DIRECTIONS, ENTRANCE GATE &amp; VENUE MAP</div>
          <p style="margin:0 0 12px;font-size:13.5px;line-height:1.6;color:#cbd5e1;">🏢 <strong>Địa chỉ / Address:</strong> <span style="color:#fb923c;font-weight:700;">${esc(address)}</span><br/><span style="font-size:12px;color:#94a3b8;">Vui lòng mang giày thể thao đế sạch (non-marking) khi vào thảm sân và đến sớm 10–15 phút để gửi xe, khởi động. / Please wear clean indoor non-marking shoes and arrive 10–15 mins early.</span></p>
          <div style="text-align:center;margin:14px 0 18px;"><a href="${esc(mapsUrl)}" target="_blank" rel="noopener" style="display:inline-block;background:linear-gradient(135deg,#dc2626 0%,#f97316 100%);color:#ffffff;font-weight:800;font-size:13.5px;padding:12px 24px;border-radius:10px;text-decoration:none;">🗺️ Mở Chỉ Đường Google Maps / Open in Google Maps</a></div>
          ${renderVenuePhoto(BOOKING_VENUE_GATE_IMAGE, 'Cổng vào sân 155 Trường Chinh', `🚪 Cổng vào cụm sân: ${esc(address)}`, 'Main Entrance Gate — 155 Truong Chinh, Thanh Xuan, Hanoi', 0)}
          ${renderVenuePhoto(BOOKING_VENUE_MAP_IMAGE, 'Sơ đồ lối vào sân (Venue Map)', '🗺️ Sơ đồ lối di chuyển từ cổng vào thẳng sân bóng (Venue Map)', 'Detailed route diagram from the main gate to the indoor volleyball court', 12)}
        </div>
        <div style="background:rgba(249,115,22,0.08);border-left:4px solid #ea580c;border-radius:12px;padding:16px 20px;">
          <p style="margin:0 0 8px;font-size:13.5px;line-height:1.6;color:#ffedd5;font-weight:600;">Nếu cần hỗ trợ gì thêm, vui lòng liên hệ:<br/><span style="font-size:12px;color:#94a3b8;font-style:italic;font-weight:400;">If you need any further assistance, please contact:</span></p>
          <div style="font-size:13.5px;line-height:1.75;color:#f8fafc;">
            <div>👤 <strong>Hoàng Quốc Duy (Nathan)</strong></div>
            <div>💬 <strong>Zalo:</strong> <a href="https://zalo.me/0768299329" target="_blank" rel="noopener" style="color:#fb923c;font-weight:700;text-decoration:none;">0768 299 329</a></div>
            <div>📸 <strong>Instagram:</strong> <a href="https://instagram.com/_nathan.hq_" target="_blank" rel="noopener" style="color:#fb923c;font-weight:700;text-decoration:none;">@_nathan.hq_</a></div>
          </div>
        </div>
      </td></tr>
      <tr><td style="background:#090d16;padding:18px 24px;text-align:center;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">© ${new Date().getFullYear()} DVA Volleyball Club · ${esc(address)}</td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  return { subject, html };
}
