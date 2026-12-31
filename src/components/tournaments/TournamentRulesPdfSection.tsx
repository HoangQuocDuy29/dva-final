import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, ExternalLink, Eye, Minus, Plus, X } from 'lucide-react';
import { buildCloudinaryDownloadUrl, sanitizePdfViewUrl } from '../../utils/cloudinary';
import { useTournamentLang } from './TournamentLangContext';

export interface TournamentRulesPdfSectionProps {
  tournamentName: string;
  rulesPdfViUrl?: string | null;
  rulesPdfViName?: string | null;
  rulesPdfEnUrl?: string | null;
  rulesPdfEnName?: string | null;
}

type PdfLangKey = 'vi' | 'en';

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.0;
const ZOOM_STEP = 0.25;
const BADGE_CLS: Record<PdfLangKey, string> = {
  vi: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  en: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
};

const detectMobileOrIOS = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return window.innerWidth < 768 || isIOS;
};

const GoogleDocsIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6 shrink-0' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6z" fill="#4285F4" />
    <path d="M14 2l6 6h-4a2 2 0 0 1-2-2V2z" fill="#A1C2FA" />
    <path d="M8 12h8v1.5H8V12zm0 3h8v1.5H8V15zm0 3h5v1.5H8V18z" fill="#FFFFFF" />
  </svg>
);

export const TournamentRulesPdfSection: React.FC<TournamentRulesPdfSectionProps> = ({
  tournamentName,
  rulesPdfViUrl,
  rulesPdfViName,
  rulesPdfEnUrl,
  rulesPdfEnName,
}) => {
  const { tr } = useTournamentLang();
  const [activeLang, setActiveLang] = useState<PdfLangKey | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isMobileOrIOS, setIsMobileOrIOS] = useState<boolean>(detectMobileOrIOS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSlowLoad, setIsSlowLoad] = useState<boolean>(false);

  useEffect(() => {
    const onResize = () => setIsMobileOrIOS(detectMobileOrIOS());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const docs = (
    [
      rulesPdfViUrl?.trim() && {
        lang: 'vi' as const,
        label: tr('Điều Lệ Tiếng Việt', 'Vietnamese Rules'),
        downloadTitle: tr('Tải bản Tiếng Việt (PDF)', 'Download Vietnamese PDF'),
        url: sanitizePdfViewUrl(rulesPdfViUrl),
        fileName: rulesPdfViName?.trim() || `${tournamentName} - Dieu Le (VI).pdf`,
      },
      rulesPdfEnUrl?.trim() && {
        lang: 'en' as const,
        label: tr('Điều Lệ Tiếng Anh', 'English Rules'),
        downloadTitle: tr('Tải bản Tiếng Anh (PDF)', 'Download English PDF'),
        url: sanitizePdfViewUrl(rulesPdfEnUrl),
        fileName: rulesPdfEnName?.trim() || `${tournamentName} - Official Rules (EN).pdf`,
      },
    ].filter(Boolean) as Array<{
      lang: PdfLangKey;
      label: string;
      downloadTitle: string;
      url: string;
      fileName: string;
    }>
  ).map((d) => ({ ...d, downloadUrl: buildCloudinaryDownloadUrl(d.url) || d.url }));

  const activeDoc = activeLang ? docs.find((d) => d.lang === activeLang) || docs[0] || null : null;
  const viewerSrc = activeDoc
    ? isMobileOrIOS
      ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(activeDoc.url)}`
      : activeDoc.url
    : '';
  const stepZoom = (delta: number) =>
    setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((z + delta) * 100) / 100)));

  const selectDocLang = (lang: PdfLangKey) => {
    if (activeLang !== lang) {
      setIsLoading(true);
      setIsSlowLoad(false);
    }
    setActiveLang(lang);
  };

  useEffect(() => {
    if (!viewerSrc) return;
    setIsLoading(true);
    setIsSlowLoad(false);
  }, [viewerSrc]);

  useEffect(() => {
    if (!viewerSrc || !isLoading) return undefined;
    const timer = window.setTimeout(() => setIsSlowLoad(true), 5000);
    return () => window.clearTimeout(timer);
  }, [viewerSrc, isLoading]);

  useEffect(() => {
    if (!activeDoc) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveLang(null);
      else if (!isMobileOrIOS && (e.key === '+' || e.key === '=')) stepZoom(ZOOM_STEP);
      else if (!isMobileOrIOS && e.key === '-') stepZoom(-ZOOM_STEP);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeDoc, isMobileOrIOS]);

  if (docs.length === 0) return null;

  return (
    <>
      <section className="rounded-3xl bg-[#0b0d12]/78 backdrop-blur-md md:backdrop-blur-xl border border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-4 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-rose-400">
              {tr('Văn Bản Chính Thức', 'Official Regulations')}
            </span>
            <h3 className="font-heading font-black text-base sm:text-lg text-white">
              {tr('Tài Liệu Điều Lệ (PDF)', 'Official Rules Documents (PDF)')}
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            {tr('Xem trực tiếp hoặc tải xuống bản PDF chính thức', 'Preview inline or download the official PDF')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {docs.map((doc) => (
            <div
              key={doc.lang}
              className="bg-[#12161f]/88 hover:bg-[#171c28]/95 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="bg-[#4285F4]/12 border border-[#4285F4]/25 rounded-lg w-10 h-10 flex items-center justify-center shrink-0">
                  <GoogleDocsIcon />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span title={doc.fileName} className="text-xs sm:text-sm font-bold text-white truncate">
                      {doc.fileName}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black uppercase shrink-0 border ${BADGE_CLS[doc.lang]}`}>
                      {doc.lang}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{doc.label}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => { setZoom(1); selectDocLang(doc.lang); }}
                  className="px-3 py-1.5 rounded-lg bg-[#F97316]/15 hover:bg-[#F97316]/25 border border-[#F97316]/40 text-orange-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{tr('Xem', 'View')}</span>
                </button>
                <a
                  href={doc.downloadUrl}
                  download={doc.fileName}
                  target="_blank"
                  rel="noreferrer"
                  title={doc.downloadTitle}
                  aria-label={doc.downloadTitle}
                  className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-colors"
                >
                  <Download className="w-4 h-4" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {activeDoc &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-md flex items-center justify-center p-0 sm:p-6"
            onClick={() => setActiveLang(null)}
            role="dialog"
            aria-modal="true"
            aria-label={activeDoc.fileName}
          >
            <div
              className="w-full h-[100dvh] sm:h-[88vh] sm:max-w-5xl rounded-none sm:rounded-2xl flex flex-col overflow-hidden bg-[#0D0F14]/98 border-0 sm:border sm:border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 sm:py-3 shrink-0 border-b border-white/10 bg-[#111520]/95">
                {/* Left: PDF Icon + Mobile VI|EN Switcher (or Filename on Desktop / Single Doc) */}
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <span className="bg-[#4285F4]/12 border border-[#4285F4]/25 rounded-lg w-9 h-9 flex items-center justify-center shrink-0">
                    <GoogleDocsIcon className="w-5 h-5 shrink-0" />
                  </span>

                  {docs.length === 2 && (
                    <div className="inline-flex sm:hidden items-center rounded-lg bg-white/[0.05] border border-white/10 p-0.5 shrink-0">
                      {(['vi', 'en'] as const).map((lk) => (
                        <button
                          key={lk}
                          type="button"
                          onClick={() => selectDocLang(lk)}
                          className={`px-2.5 h-7 rounded-md text-[11px] font-mono font-black uppercase cursor-pointer transition-colors ${
                            activeDoc.lang === lk
                              ? lk === 'vi'
                                ? 'bg-[#F97316] text-white'
                                : 'bg-[#38BDF8] text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {lk}
                        </button>
                      ))}
                    </div>
                  )}

                  <span
                    title={activeDoc.fileName}
                    className={`${docs.length === 2 ? 'hidden sm:inline' : 'inline'} text-xs sm:text-sm font-bold text-white truncate`}
                  >
                    {activeDoc.fileName}
                  </span>

                  {docs.length === 1 && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black uppercase shrink-0 border ${BADGE_CLS[activeDoc.lang]}`}>
                      {activeDoc.lang}
                    </span>
                  )}
                </div>

                {/* Right: Desktop Zoom + Desktop VI|EN + Download + Open New Tab + Close X */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {!isMobileOrIOS && (
                    <div className="hidden sm:flex items-center rounded-lg bg-white/[0.05] border border-white/10 p-0.5">
                      <button
                        type="button"
                        onClick={() => stepZoom(-ZOOM_STEP)}
                        disabled={zoom <= MIN_ZOOM}
                        title={tr('Thu nhỏ', 'Zoom out')}
                        aria-label={tr('Thu nhỏ', 'Zoom out')}
                        className="w-7 h-7 rounded-md hover:bg-white/10 disabled:opacity-35 text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom(1)}
                        title={tr('Đặt lại 100%', 'Reset zoom to 100%')}
                        className="px-2 h-7 text-[11px] font-mono font-bold text-slate-200 hover:text-white tabular-nums cursor-pointer"
                      >
                        {Math.round(zoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => stepZoom(ZOOM_STEP)}
                        disabled={zoom >= MAX_ZOOM}
                        title={tr('Phóng to', 'Zoom in')}
                        aria-label={tr('Phóng to', 'Zoom in')}
                        className="w-7 h-7 rounded-md hover:bg-white/10 disabled:opacity-35 text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {docs.length === 2 && (
                    <div className="hidden sm:inline-flex items-center rounded-lg bg-white/[0.05] border border-white/10 p-0.5">
                      {(['vi', 'en'] as const).map((lk) => (
                        <button
                          key={lk}
                          type="button"
                          onClick={() => selectDocLang(lk)}
                          className={`px-2.5 h-7 rounded-md text-[11px] font-mono font-black uppercase cursor-pointer transition-colors ${
                            activeDoc.lang === lk
                              ? lk === 'vi'
                                ? 'bg-[#F97316] text-white'
                                : 'bg-[#38BDF8] text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {lk}
                        </button>
                      ))}
                    </div>
                  )}

                  <a
                    href={activeDoc.downloadUrl}
                    download={activeDoc.fileName}
                    target="_blank"
                    rel="noreferrer"
                    title={tr('Tải về PDF', 'Download PDF')}
                    aria-label={tr('Tải về PDF', 'Download PDF')}
                    className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <a
                    href={activeDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    title={tr('Mở tab mới', 'Open new tab')}
                    aria-label={tr('Mở tab mới', 'Open new tab')}
                    className="w-9 h-9 sm:w-auto sm:px-2.5 sm:h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-[11px] font-bold text-sky-300 inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    <span className="hidden sm:inline">{tr('Mở tab mới', 'Open new tab')}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveLang(null)}
                    aria-label={tr('Đóng', 'Close')}
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-rose-500/25 border border-white/10 hover:border-rose-500/40 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                className="relative flex-1 w-full min-h-0 overflow-auto [-webkit-overflow-scrolling:touch] bg-[#0D0F14]"
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                {isLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-4 text-center bg-[#0D0F14]">
                    <div
                      className="w-8 h-8 border-2 border-white/15 border-t-orange-500 rounded-full animate-spin"
                      aria-hidden="true"
                    />
                    <p className="text-xs sm:text-sm font-medium text-slate-300">
                      {tr('Đang tải tài liệu điều lệ...', 'Loading official rules...')}
                    </p>
                    {isSlowLoad && (
                      <div className="mt-1 flex flex-col items-center gap-2">
                        <span className="text-xs text-slate-400">
                          {tr('Tải hơi lâu?', 'Taking longer than expected?')}
                        </span>
                        <a
                          href={activeDoc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-bold text-sky-300 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{tr('Mở bản gốc (Open new tab)', 'Open original (Open new tab)')}</span>
                        </a>
                      </div>
                    )}
                  </div>
                )}
                <iframe
                  key={viewerSrc}
                  src={viewerSrc}
                  title={activeDoc.fileName}
                  onLoad={() => setIsLoading(false)}
                  style={isMobileOrIOS ? undefined : { transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                  className={`w-full h-full border-0 transition-opacity duration-200 ${
                    isLoading ? 'opacity-0' : 'opacity-100 bg-white'
                  }`}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
