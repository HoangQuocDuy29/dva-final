import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import { PolicyModal } from './PolicyModal';
import { PolicyKey } from './policies/PolicyContent';
import { parseSupportedLang } from '../lib/i18n';

interface TermsConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  lang?: 'en' | 'vi';
  error?: boolean | string;
  className?: string;
}

const LINK_BTN_CLS =
  'inline p-0 m-0 bg-transparent border-0 text-left font-semibold text-orange-400 hover:text-orange-300 underline decoration-orange-400/50 underline-offset-2 transition-colors cursor-pointer';

export const TermsConsentCheckbox: React.FC<TermsConsentCheckboxProps> = ({
  checked,
  onChange,
  lang,
  error,
  className = '',
}) => {
  const id = useId();
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const { i18n } = useTranslation('common');
  const urlLang =
    typeof window !== 'undefined'
      ? parseSupportedLang(new URLSearchParams(window.location.search).get('lang'))
      : null;
  const resolvedLang: 'en' | 'vi' =
    lang ?? urlLang ?? (i18n.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en');
  const t = i18n.getFixedT(resolvedLang, 'common');
  const hasError = Boolean(error) && !checked;
  const errorText = typeof error === 'string' && error.trim() ? error : t('termsConsent.required');

  const openPolicy = (policy: PolicyKey) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setActivePolicy(policy);
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div
        className={`flex items-start gap-2.5 px-3.5 py-3 rounded-2xl border transition-colors ${
          hasError
            ? 'bg-orange-500/[0.07] border-orange-500/50'
            : 'bg-white/[0.03] border-white/10 hover:border-white/20'
        }`}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#F97316] cursor-pointer"
        />
        <div className="text-[11px] sm:text-xs text-slate-300 leading-relaxed select-none">
          <label htmlFor={id} className="cursor-pointer">
            {t('termsConsent.prefix')}
          </label>
          <button type="button" onClick={openPolicy('terms')} className={LINK_BTN_CLS}>
            {t('termsConsent.terms')}
          </button>
          <label htmlFor={id} className="cursor-pointer">
            {t('termsConsent.comma')}
          </label>
          <button type="button" onClick={openPolicy('privacy')} className={LINK_BTN_CLS}>
            {t('termsConsent.privacy')}
          </button>
          <label htmlFor={id} className="cursor-pointer">
            {t('termsConsent.and')}
          </label>
          <button type="button" onClick={openPolicy('refund')} className={LINK_BTN_CLS}>
            {t('termsConsent.refund')}
          </button>
          <label htmlFor={id} className="cursor-pointer">
            {t('termsConsent.suffix')}
          </label>
        </div>
      </div>

      {hasError && (
        <p role="alert" className="text-[11px] font-semibold text-orange-400 flex items-center gap-1.5 px-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorText}</span>
        </p>
      )}

      <PolicyModal
        activePolicy={activePolicy}
        onClose={() => setActivePolicy(null)}
        onSelectPolicy={setActivePolicy}
        initialLang={resolvedLang}
      />
    </div>
  );
};
