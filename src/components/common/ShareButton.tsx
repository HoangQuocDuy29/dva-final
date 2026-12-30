import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Share2, Check } from 'lucide-react';
import { withCurrentLangParam } from '../../lib/i18n';

export interface ShareButtonProps {
  url: string;
  title: string;
  text?: string;
  label?: string;
  className?: string;
  iconOnlyOnMobile?: boolean;
}

export const ShareButton: React.FC<ShareButtonProps> = ({
  url,
  title,
  text,
  label,
  className = '',
  iconOnlyOnMobile = false,
}) => {
  const { t } = useTranslation('news');
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const resolvedLabel = label ?? t('share.button');
  const copiedToastText = t('share.copiedToast');

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerCopiedFeedback = () => {
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  };

  const copyFallback = async () => {
    const targetUrl = withCurrentLangParam(url);
    try {
      await navigator.clipboard.writeText(targetUrl);
      triggerCopiedFeedback();
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = targetUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      triggerCopiedFeedback();
    }
  };

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);

    if (isMobile && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: text || title, url: withCurrentLangParam(url) });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    await copyFallback();
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={resolvedLabel}
      title={copied ? copiedToastText : t('share.tooltip')}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${
        copied
          ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-400'
          : className || 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700 text-slate-200 hover:text-white'
      }`}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className={iconOnlyOnMobile ? 'hidden sm:inline' : ''}>{copiedToastText}</span>
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span className={iconOnlyOnMobile ? 'hidden sm:inline' : ''}>{resolvedLabel}</span>
        </>
      )}
    </button>
  );
};
