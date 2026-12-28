import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, Loader2, Mail, QrCode, Send, Settings2, X } from 'lucide-react';
import { Booking, Court } from '../../../../types';
import { bookingService } from '../../../../services/api';
import {
  BOOKING_VENUE_ADDRESS,
  BOOKING_VENUE_MAPS_URL,
  buildBookingApprovedEmail,
  formatBookingAddonsSummary,
} from '../../../../shared/bookingConfirmEmail';

interface Props {
  booking: Booking | null;
  courtsList: Court[];
  onClose: () => void;
  onSent: (updatedBooking: Booking, recipientEmail: string) => void;
}

const PLACEHOLDER_EMAIL = 'booking@dva.vn';
const INPUT_CLS =
  'w-full px-3.5 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20 transition-colors';
const FOCUS_RING_CLS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40';

export const BookingConfirmEmailModal: React.FC<Props> = ({ booking, courtsList, onClose, onSent }) => {
  const [tab, setTab] = useState<'CONFIG' | 'PREVIEW'>('CONFIG');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [isPaid, setIsPaid] = useState(false);
  const [customNote, setCustomNote] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    const raw = (booking.customerEmail || '').trim();
    setRecipientEmail(raw.toLowerCase() === PLACEHOLDER_EMAIL ? '' : raw);
    setCustomerName(booking.customerName || '');
    setIsPaid(booking.paymentStatus === 'PAID');
    setCustomNote('');
    setTab('CONFIG');
    setErrorMsg(null);
  }, [booking]);

  const court = useMemo(() => courtsList.find((c) => c.id === booking?.courtId), [booking, courtsList]);
  const preview = useMemo(
    () =>
      booking
        ? buildBookingApprovedEmail({
            bookingCode: booking.bookingCode,
            customerName: customerName.trim() || booking.customerName,
            customerPhone: booking.customerPhone,
            recipientEmail: recipientEmail.trim(),
            courtName: booking.courtName || court?.name || 'BTL Thong Tin court',
            subCourt: booking.subCourt,
            bookingDate: booking.bookingDate,
            startTime: booking.startTime,
            endTime: booking.endTime,
            totalHours: booking.totalHours,
            addons: booking.addons,
            totalPrice: booking.totalPrice,
            isPaid,
            customNote,
            courtAddress: court?.address || BOOKING_VENUE_ADDRESS,
            mapsUrl: BOOKING_VENUE_MAPS_URL,
          })
        : null,
    [booking, customerName, recipientEmail, court, isPaid, customNote]
  );

  if (!booking || !preview) return null;

  const addonsText = formatBookingAddonsSummary(booking.addons);
  const courtDisplay = booking.subCourt ? `${booking.courtName} — ${booking.subCourt}` : booking.courtName;
  const needsEmailInput = !booking.customerEmail?.trim() || booking.customerEmail.trim().toLowerCase() === PLACEHOLDER_EMAIL;

  const summaryItems: Array<[string, string, string]> = [
    ['Mã đặt sân', booking.bookingCode, 'font-mono font-bold text-sky-300'],
    ['Sân đặt', courtDisplay, 'font-bold text-orange-300'],
    ['Ngày • Khung giờ', `${booking.bookingDate} • ${booking.startTime} - ${booking.endTime} (${booking.totalHours}h)`, 'font-mono text-white'],
    ['Tổng tiền • SĐT', `${booking.totalPrice.toLocaleString('vi-VN')} đ • ${booking.customerPhone}`, 'font-mono font-bold text-emerald-400'],
  ];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = recipientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Vui lòng nhập địa chỉ Email nhận hợp lệ trước khi gửi.');
      setTab('CONFIG');
      return;
    }
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await bookingService.sendConfirmationEmail(booking.id, {
        recipientEmail: cleanEmail,
        customerName: customerName.trim() || booking.customerName,
        isPaid,
        customNote: customNote.trim() || undefined,
      });
      onSent(res.booking || { ...booking, customerEmail: cleanEmail }, cleanEmail);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể gửi email xác nhận qua Resend.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => !sending && onClose()}
    >
      <form
        onSubmit={handleSend}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden bg-[#0B0F17]/75 backdrop-blur-xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.6)] rounded-2xl text-white"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-orange-400 shrink-0" /> Gửi Email Xác Nhận Đặt Sân
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 font-mono truncate">
              {booking.bookingCode} • {courtDisplay} • {booking.bookingDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            aria-label="Đóng"
            className={`w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0 ${FOCUS_RING_CLS}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="grid grid-cols-2 gap-1 bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl">
            {([['CONFIG', Settings2, 'Cấu hình'], ['PREVIEW', Eye, 'Xem trước Email (Preview)']] as const).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-1.5 px-3.5 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${FOCUS_RING_CLS} ${
                  tab === id
                    ? 'bg-gradient-to-r from-[#EA580C] to-[#DC2626] text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          <label
            className={`inline-flex items-center gap-2 text-[11px] font-bold px-3 py-1.5 rounded-xl border transition-colors cursor-pointer select-none ${
              isPaid
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/15'
                : 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/15'
            }`}
          >
            <input
              type="checkbox"
              checked={isPaid}
              onChange={(e) => setIsPaid(e.target.checked)}
              className="accent-emerald-500 w-3.5 h-3.5 cursor-pointer focus:outline-none"
            />
            <span>Khách đã thanh toán</span>
          </label>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-rose-200">
              {errorMsg}
            </div>
          )}

          {tab === 'CONFIG' ? (
            <>
              <div className="bg-white/[0.03] border border-white/[0.08] rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {summaryItems.map(([label, val, cls]) => (
                  <div key={label}>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">{label}</span>
                    <span className={cls}>{val}</span>
                  </div>
                ))}
                {addonsText && (
                  <div className="sm:col-span-2 pt-1.5 border-t border-white/[0.06]">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Add-ons</span>
                    <span className="text-slate-200">{addonsText}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-200 mb-1">
                    Email nhận <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="khachhang@gmail.com"
                    className={INPUT_CLS}
                  />
                  {needsEmailInput && (
                    <span className="block mt-1 text-[10.5px] text-amber-300">
                      Đơn chưa có email thật — nhập tại đây sẽ tự lưu lại cho đơn.
                    </span>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-200 mb-1">Tên khách hiển thị</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div
                className={`flex items-start gap-2.5 p-3.5 rounded-xl border ${
                  isPaid
                    ? 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-100'
                    : 'bg-amber-500/[0.08] border-amber-500/20 text-amber-100'
                }`}
              >
                {isPaid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <QrCode className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <p className="text-[11.5px] leading-relaxed">
                  {isPaid
                    ? 'ĐÃ THANH TOÁN / PAID: Ẩn hoàn toàn mã VietQR trong email, chỉ gửi xác nhận lịch đặt sân và hướng dẫn cổng sân & Venue Map.'
                    : `CHƯA THANH TOÁN: Tự động nhúng mã VietQR MB Bank (0002090671521 — HOANG QUOC DUY) số tiền ${booking.totalPrice.toLocaleString('vi-VN')} đ với nội dung CK "${booking.bookingCode}".`}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-200 mb-1">Lời nhắn thêm từ BQL (tuỳ chọn)</label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="VD: Bóng thi đấu đã được chuẩn bị sẵn tại bàn kỹ thuật..."
                  className={`${INPUT_CLS} py-2 resize-none`}
                />
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
              <div className="px-4 py-2 border-b border-white/[0.06] text-[11px] space-y-0.5">
                <div className="truncate">
                  <span className="text-slate-400">To: </span>
                  <span className="font-mono text-sky-300">{recipientEmail.trim() || '(Chưa nhập email nhận)'}</span>
                </div>
                <div className="truncate">
                  <span className="text-slate-400">Subject: </span>
                  <span className="font-bold text-white">{preview.subject}</span>
                </div>
              </div>
              <iframe
                key={`${booking.id}-${isPaid}-${preview.html.length}`}
                title="Xem trước Email Xác Nhận Đặt Sân"
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                srcDoc={preview.html}
                className="w-full h-[450px] bg-[#0B0F19] border-0 block"
              />
            </div>
          )}
        </div>

        <div className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.06] flex items-center justify-end gap-2.5 shrink-0 text-xs">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className={`h-9 px-4 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 rounded-xl font-semibold transition-colors cursor-pointer ${FOCUS_RING_CLS}`}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={sending}
            className={`h-9 px-5 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#DC2626] hover:brightness-110 transition-all shadow-lg shadow-orange-600/20 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING_CLS}`}
          >
            {sending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang gửi...
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" /> Gửi Email Xác Nhận
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
