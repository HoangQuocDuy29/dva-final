import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import type {
  Booking,
  GuestSessionRecord,
  StoreOrder,
  Tournament,
  TournamentTeam,
} from '../../types';

export interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface ReceiptData {
  code: string;
  paidAt: string;
  payerName: string;
  payerPhone?: string;
  items: ReceiptItem[];
  totalAmount: number;
  method: string;
  status: string;
  verifyUrl?: string;
}

const SITE_ORIGIN = 'https://dva-volleyball-hanoi.com';

const formatVnd = (n: number): string => `${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN')} đ`;

function formatDateTime(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return iso || '';
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isPaidStatus(status: string): boolean {
  const s = (status || '').toUpperCase();
  return s === 'PAID' || s === 'VERIFIED' || s === 'SHIPPED' || s === 'COMPLETED';
}

export function mapBookingToReceipt(b: Booking): ReceiptData {
  const items: ReceiptItem[] = [
    {
      name: `Thuê sân ${b.courtName}${b.subCourt ? ` (${b.subCourt})` : ''} · ${b.startTime}-${b.endTime} (${b.bookingDate})`,
      quantity: 1,
      unitPrice: b.courtPrice || b.totalPrice,
    },
  ];
  if (b.addons?.mineralWaterBottles > 0) {
    items.push({ name: 'Nước khoáng', quantity: b.addons.mineralWaterBottles, unitPrice: 10000 });
  }
  if (b.addons?.mikasaBallCrate) {
    items.push({ name: 'Thuê rổ bóng Mikasa', quantity: 1, unitPrice: 100000 });
  }
  if (b.addons?.certifiedReferee) {
    items.push({ name: 'Trọng tài điều hành', quantity: 1, unitPrice: 200000 });
  }
  return {
    code: b.bookingCode || b.id,
    paidAt: formatDateTime(b.customerConfirmedAt || b.createdAt),
    payerName: b.customerName,
    payerPhone: b.customerPhone,
    items,
    totalAmount: b.totalPrice,
    method: 'VietQR / Chuyển khoản',
    status: b.paymentStatus,
    verifyUrl: `${SITE_ORIGIN}/services/court-booking`,
  };
}

export function mapOrderToReceipt(o: StoreOrder): ReceiptData {
  const items: ReceiptItem[] =
    Array.isArray(o.items) && o.items.length > 0
      ? o.items.map((it) => ({
          name: `${it.productName}${it.size ? ` (${it.size})` : ''}`,
          quantity: Math.max(1, Number(it.quantity) || 1),
          unitPrice: Number(it.unitPrice) || 0,
        }))
      : [{ name: `Đơn hàng DVA Shop`, quantity: Math.max(1, o.quantity || 1), unitPrice: o.totalAmount }];

  return {
    code: o.orderCode,
    paidAt: formatDateTime(o.customerConfirmedAt || o.createdAt),
    payerName: o.customerName,
    payerPhone: o.customerPhone,
    items,
    totalAmount: o.totalAmount,
    method: 'VietQR / Chuyển khoản',
    status: o.status || o.paymentStatus || 'PAID',
    verifyUrl: `${SITE_ORIGIN}/shop`,
  };
}

export function mapTournamentTeamToReceipt(
  team: TournamentTeam,
  tournament: Pick<Tournament, 'name' | 'slug'>
): ReceiptData {
  return {
    code: team.transferContent || `DVA-TOUR-${team.shortName || team.id.slice(0, 6).toUpperCase()}`,
    paidAt: formatDateTime(team.paidAt || team.customerConfirmedAt || team.createdAt),
    payerName: `${team.name}${team.captainName ? ` (${team.captainName})` : ''}`,
    payerPhone: team.captainPhone,
    items: [
      {
        name: `Lệ phí giải ${tournament.name}`,
        quantity: 1,
        unitPrice: team.entryFeeAmount,
      },
    ],
    totalAmount: team.entryFeeAmount,
    method: 'VietQR / Chuyển khoản',
    status: team.paymentStatus,
    verifyUrl: `${SITE_ORIGIN}/tournaments/${tournament.slug}`,
  };
}

export function mapGuestSessionToReceipt(g: GuestSessionRecord): ReceiptData {
  return {
    code: g.transferContent || g.id,
    paidAt: formatDateTime(g.paidAt || g.createdAt),
    payerName: g.guestName,
    payerPhone: g.phone,
    items: [
      {
        name: `Drop-in Scrimmage (${g.level}) · ${g.sessionDate} ${g.sessionTime}`,
        quantity: 1,
        unitPrice: g.amount,
      },
    ],
    totalAmount: g.amount,
    method: 'VietQR / Chuyển khoản',
    status: g.paymentStatus,
    verifyUrl: `${SITE_ORIGIN}/services/training-scrimmage`,
  };
}

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, onClose }) => {
  useEffect(() => {
    if (!receipt) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt, onClose]);

  if (!receipt) return null;

  const paid = isPaidStatus(receipt.status);
  const verifyUrl = receipt.verifyUrl || SITE_ORIGIN;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=96x96&margin=2&data=${encodeURIComponent(verifyUrl)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Biên nhận thanh toán"
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto print:static print:inset-auto print:p-0 print:bg-white print:block"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] mx-auto my-auto space-y-3 print:m-0 print:space-y-0"
      >
        {/* Thermal Receipt Paper */}
        <div
          id="dva-receipt-print"
          className="w-full max-w-[360px] mx-auto bg-white text-black font-mono text-xs p-5 shadow-2xl rounded-lg print:rounded-none print:shadow-none print:max-w-[80mm] print:p-2"
        >
          {/* Club Header */}
          <div className="text-center space-y-1 pb-3">
            <img
              src="/logo.webp"
              alt="DVA Volleyball Club"
              className="w-11 h-11 mx-auto object-contain grayscale contrast-125"
            />
            <div className="font-bold text-sm tracking-wide">DVA VOLLEYBALL CLUB</div>
            <div className="text-[11px] leading-snug text-black/80">
              155 Trường Chinh, Thanh Xuân, Hà Nội
            </div>
            <div className="text-[11px] text-black/80">Zalo/Hotline: 0768299329</div>
          </div>

          {/* Receipt Title */}
          <div className="border-t border-b border-dashed border-black/40 py-2.5 text-center">
            <div className="font-bold text-[13px] tracking-wider">BIÊN NHẬN THANH TOÁN</div>
            <div className="text-[10px] tracking-widest text-black/70">PAYMENT RECEIPT</div>
          </div>

          {/* General Info */}
          <div className="py-3 space-y-1.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-black/70 shrink-0">Mã phiếu:</span>
              <span className="font-bold text-right break-all">{receipt.code}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-black/70 shrink-0">Ngày giờ:</span>
              <span className="text-right tabular-nums">{receipt.paidAt}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-black/70 shrink-0">Khách hàng:</span>
              <span className="font-bold text-right">{receipt.payerName}</span>
            </div>
            {receipt.payerPhone && (
              <div className="flex justify-between gap-2">
                <span className="text-black/70 shrink-0">Điện thoại:</span>
                <span className="text-right tabular-nums">{receipt.payerPhone}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-black/70 shrink-0">Phương thức:</span>
              <span className="text-right">{receipt.method}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-black/70 shrink-0">Trạng thái:</span>
              <span className="font-bold text-right">
                {paid ? 'ĐÃ THANH TOÁN' : 'CHỜ XÁC NHẬN'}
              </span>
            </div>
          </div>

          {/* Line Items */}
          <div className="border-t border-dashed border-black/40 py-3 space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase text-black/70">
              <span>Chi tiết khoản thu</span>
              <span>Thành tiền</span>
            </div>
            {receipt.items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-start gap-2 leading-snug">
                <span className="min-w-0 flex-1">
                  {item.name} <span className="font-bold">×{item.quantity}</span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  {formatVnd(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Total */}
          <div className="border-t border-dashed border-black/40 pt-3 pb-3 flex justify-between items-center text-sm font-bold">
            <span>TỔNG CỘNG</span>
            <span className="tabular-nums">{formatVnd(receipt.totalAmount)}</span>
          </div>

          {/* Footer + Mini Verify QR */}
          <div className="border-t border-dashed border-black/40 pt-3 text-center space-y-2">
            <p className="text-[11px] leading-snug">
              Cảm ơn bạn đã đồng hành cùng DVA Volleyball Club!
            </p>
            <img
              src={qrSrc}
              alt="QR kiểm tra giao dịch"
              loading="lazy"
              className="w-16 h-16 mx-auto border border-black/15 p-0.5 bg-white"
            />
            <div className="text-[10px] text-black/70 break-all">
              {verifyUrl.replace(/^https?:\/\//, '')}
            </div>
          </div>
        </div>

        {/* Action Bar (hidden when printing) */}
        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 h-10 px-4 rounded-xl bg-white hover:bg-slate-100 text-black font-bold text-xs inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>In / Lưu PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>
      </div>
    </div>
  );
};
