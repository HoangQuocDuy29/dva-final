import React, { useEffect, useState } from 'react';
import { CalendarDays, ExternalLink, FileText, Maximize2, X } from 'lucide-react';
import { buildCloudinarySrcSet, optimizeCloudinaryUrl } from '../../utils/cloudinary';
import { useTournamentLang } from './TournamentLangContext';

interface TournamentDocsGalleryProps {
  tournamentName: string;
  rulesPosterUrl?: string | null;
  timelinePosterUrl?: string | null;
  compact?: boolean;
}

interface PosterItem {
  id: 'rules' | 'timeline';
  title: string;
  subtitle: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
}

/**
 * Lightweight zero-dependency BTC document poster gallery + click-to-zoom lightbox.
 * Uses solid surfaces (zero per-card backdrop-blur) to preserve the <= 2 blur GPU budget.
 */
export const TournamentDocsGallery: React.FC<TournamentDocsGalleryProps> = ({
  tournamentName,
  rulesPosterUrl,
  timelinePosterUrl,
  compact = false,
}) => {
  const { tr } = useTournamentLang();
  const [zoomed, setZoomed] = useState<PosterItem | null>(null);

  const items: PosterItem[] = [];
  if (rulesPosterUrl && rulesPosterUrl.trim()) {
    items.push({
      id: 'rules',
      title: tr('Poster Điều Lệ Chính Thức', 'Official Rules Poster'),
      subtitle: tr('Quy định thi đấu & cơ cấu giải thưởng từ Ban Tổ Chức', 'Competition regulations & prize structure from the Organizing Committee'),
      url: rulesPosterUrl.trim(),
      icon: FileText,
      badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
    });
  }
  if (timelinePosterUrl && timelinePosterUrl.trim()) {
    items.push({
      id: 'timeline',
      title: tr('Bảng Timeline & Lịch Thi Đấu', 'Official Timeline & Schedule'),
      subtitle: tr('Khung giờ đấu, chia bảng & sơ đồ sân', 'Match times, pool assignments & court layout'),
      url: timelinePosterUrl.trim(),
      icon: CalendarDays,
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    });
  }

  useEffect(() => {
    if (!zoomed) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomed]);

  if (items.length === 0) return null;

  return (
    <>
      <section className="rounded-3xl bg-white/[0.03] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#F97316]">
              {tr('Tài Liệu Chính Thức Từ BTC', 'Official Tournament Documents')}
            </span>
            <h3 className="font-heading font-black text-base sm:text-lg text-white">
              {tr('Poster Điều Lệ & Timeline Lịch Đấu', 'Rules Poster & Match Timeline')}
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            {tr('Chạm vào ảnh để phóng to xem chi tiết', 'Tap any image to expand and view details')}
          </span>
        </div>

        <div
          className={`grid gap-4 ${
            items.length === 1 ? 'grid-cols-1 max-w-2xl' : 'grid-cols-1 md:grid-cols-2'
          }`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const previewSrc = optimizeCloudinaryUrl(item.url, 'detail');
            const previewSrcSet = buildCloudinarySrcSet(item.url, [400, 600, 1000]);
            return (
              <div
                key={item.id}
                className="group rounded-2xl bg-white/[0.025] hover:bg-white/[0.045] border border-white/[0.08] hover:border-[#F97316]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden transition-colors flex flex-col"
              >
                <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`p-1.5 rounded-lg border shrink-0 ${item.badgeClass}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.title}</div>
                      {!compact && (
                        <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setZoomed(item)}
                    className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>{tr('Phóng to', 'Expand')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setZoomed(item)}
                  className="relative w-full bg-black/30 flex items-center justify-center overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={previewSrc}
                    srcSet={previewSrcSet}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    alt={`${tournamentName} — ${item.title}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`w-full object-contain transition-transform duration-300 group-hover:scale-[1.02] ${
                      compact ? 'max-h-[300px]' : 'max-h-[420px]'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full-screen Click-to-Zoom Lightbox (Spatial Glassmorphism) */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#07090E]/92 backdrop-blur-2xl p-3 sm:p-6"
          onClick={() => setZoomed(null)}
        >
          <div
            className="flex items-center justify-between gap-3 pb-3 border-b border-white/10 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm font-heading font-black text-white truncate">
                {zoomed.title} · {tournamentName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">{zoomed.subtitle}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={zoomed.url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-sky-300 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{tr('Mở ảnh gốc', 'Open Original')}</span>
              </a>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="Close preview"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center pt-3 overflow-auto">
            <img
              src={optimizeCloudinaryUrl(zoomed.url, 'zoom')}
              alt={`${tournamentName} — ${zoomed.title}`}
              decoding="async"
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
};
