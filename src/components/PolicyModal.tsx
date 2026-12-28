import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Check, ExternalLink, FileText, X } from 'lucide-react';
import { POLICY_CONTENT, POLICY_ROUTES, PolicyKey, PolicyLang, PolicySections } from './policies/PolicyContent';

export interface PolicyModalProps {
  activePolicy: PolicyKey | null;
  onClose: () => void;
  initialLang?: PolicyLang;
  onSelectPolicy?: (policy: PolicyKey) => void;
}

const POLICY_KEYS: readonly PolicyKey[] = ['terms', 'privacy', 'refund'] as const;

export const PolicyModal: React.FC<PolicyModalProps> = ({ activePolicy, onClose, initialLang, onSelectPolicy }) => {
  const { i18n } = useTranslation('common');
  const defaultLang: PolicyLang = initialLang ?? (i18n.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en');
  const [modalLang, setModalLang] = useState<PolicyLang>(defaultLang);

  useEffect(() => {
    if (activePolicy) setModalLang(defaultLang);
  }, [activePolicy, defaultLang]);

  useEffect(() => {
    if (!activePolicy || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [activePolicy, onClose]);

  if (!activePolicy || typeof document === 'undefined') return null;

  const doc = POLICY_CONTENT[activePolicy][modalLang];
  const fullPageHref = modalLang === 'en' ? `${POLICY_ROUTES[activePolicy]}?lang=en` : POLICY_ROUTES[activePolicy];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dva-policy-modal-title"
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => { e.stopPropagation(); onClose(); }}
    >
      <div
        className="w-full max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden rounded-3xl bg-[#0B0F19] border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 bg-white/[0.02] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-black uppercase tracking-wider">
              <FileText className="w-3 h-3 shrink-0" /> {doc.badge}
            </span>
            <h2 id="dva-policy-modal-title" className="font-heading font-black text-base sm:text-xl text-white leading-snug">
              {doc.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div role="group" aria-label="Policy language" className="inline-flex items-center p-0.5 rounded-full bg-white/[0.06] border border-white/12 text-[11px] font-bold">
              {(['vi', 'en'] as const).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => setModalLang(lng)}
                  className={`px-2.5 py-1 rounded-full uppercase cursor-pointer transition-colors ${
                    modalLang === lng ? 'bg-gradient-to-r from-[#B91C1C] to-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lng}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={modalLang === 'vi' ? 'Đóng' : 'Close'}
              className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {onSelectPolicy && (
          <div className="px-4 sm:px-6 py-2 border-b border-white/10 bg-[#07090F] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {POLICY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onSelectPolicy(key)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                  key === activePolicy
                    ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {POLICY_CONTENT[key][modalLang].shortTab}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{doc.subtitle}</p>
          <PolicySections policy={activePolicy} lang={modalLang} compact />
          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.08] px-4 py-3 text-[11px] text-slate-400 leading-relaxed">
            <strong className="text-slate-200">DVA Volleyball Club</strong> · Hoàng Quốc Duy · MST{' '}
            <span className="font-mono text-orange-300">034203006902</span> · 155 Trường Chinh, Thanh Xuân, Hà Nội · Zalo{' '}
            <span className="font-mono text-slate-200">0768 299 329</span>
          </div>
        </div>

        <div className="px-4 sm:px-6 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-white/[0.02] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <a href={fullPageHref} target="_blank" rel="noopener noreferrer" className="text-[11px] sm:text-xs font-semibold text-slate-400 hover:text-orange-300 inline-flex items-center gap-1">
            <span>{modalLang === 'vi' ? 'Mở trang đầy đủ' : 'Open standalone page'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer ml-auto"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{modalLang === 'vi' ? 'Đã hiểu & Đóng' : 'Got it & Close'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
