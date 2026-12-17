import React from 'react';
import { AlertTriangle, Calendar, MessageCircle, Phone } from 'lucide-react';
import { DEFAULT_COMMERCE_PAUSE_MESSAGE, useSystemStatus } from '../../context/SystemStatusContext';

const formatVnDate = (ymd?: string | null): string | null => {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
};

interface CommercePauseBannerProps {
  compact?: boolean;
  className?: string;
}

/**
 * Single-layer frosted-glass banner displayed across transactional surfaces
 * when SUPERADMIN enables Commerce Pause / Maintenance Mode.
 */
export const CommercePauseBanner: React.FC<CommercePauseBannerProps> = ({
  compact = false,
  className = '',
}) => {
  const { commercePaused, message, pauseStartDate, pauseEndDate } = useSystemStatus();
  if (!commercePaused) return null;

  const displayMessage = message?.trim() || DEFAULT_COMMERCE_PAUSE_MESSAGE;
  const startStr = formatVnDate(pauseStartDate);
  const endStr = formatVnDate(pauseEndDate);
  const scheduleLabel =
    startStr && endStr
      ? `Thời gian dự kiến: ${startStr} – ${endStr}`
      : endStr
        ? `Dự kiến mở lại: ${endStr}`
        : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] ring-1 ring-amber-500/35 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                Đang bảo trì
              </span>
              <h3 className="font-heading font-extrabold text-sm sm:text-base text-white">
                Đang bảo trì — Tạm dừng nhận đơn trực tuyến
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {displayMessage}
            </p>
            {scheduleLabel && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] font-semibold">
                <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{scheduleLabel}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="https://zalo.me/0768299329"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-extrabold text-xs transition-all cursor-pointer whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Liên hệ Zalo 0768 299 329</span>
          </a>
          <a
            href="tel:0768299329"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-slate-200 hover:text-white font-bold text-xs transition-colors whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-mono">0768 299 329</span>
          </a>
        </div>
      </div>
    </div>
  );
};
