import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';

interface TermsConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  lang?: 'en' | 'vi';
  error?: boolean | string;
  className?: string;
}

const LINK_CLS =
  'text-orange-400 hover:text-orange-300 font-semibold underline decoration-orange-400/50 underline-offset-2 transition-colors';

export const TermsConsentCheckbox: React.FC<TermsConsentCheckboxProps> = ({
  checked,
  onChange,
  lang,
  error,
  className = '',
}) => {
  const id = useId();
  const { i18n } = useTranslation('common');
  const resolvedLang: 'en' | 'vi' =
    lang ?? (i18n.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en');
  const t = i18n.getFixedT(resolvedLang, 'common');
  const hasError = Boolean(error) && !checked;
  const errorText = typeof error === 'string' && error.trim() ? error : t('termsConsent.required');

  const stop = (e: React.MouseEvent) => e.stopPropagation();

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
        <label htmlFor={id} className="text-[11px] sm:text-xs text-slate-300 leading-relaxed cursor-pointer select-none">
          {t('termsConsent.prefix')}
          <a href="/policies/terms" target="_blank" rel="noopener noreferrer" onClick={stop} className={LINK_CLS}>
            {t('termsConsent.terms')}
          </a>
          {t('termsConsent.comma')}
          <a href="/policies/privacy" target="_blank" rel="noopener noreferrer" onClick={stop} className={LINK_CLS}>
            {t('termsConsent.privacy')}
          </a>
          {t('termsConsent.and')}
          <a href="/policies/refund" target="_blank" rel="noopener noreferrer" onClick={stop} className={LINK_CLS}>
            {t('termsConsent.refund')}
          </a>
          {t('termsConsent.suffix')}
        </label>
      </div>
      {hasError && (
        <p role="alert" className="text-[11px] font-semibold text-orange-400 flex items-center gap-1.5 px-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorText}</span>
        </p>
      )}
    </div>
  );
};
