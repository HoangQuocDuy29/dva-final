import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from '../locales/en/common.json';
import viCommon from '../locales/vi/common.json';
import enNews from '../locales/en/news.json';
import viNews from '../locales/vi/news.json';
import enTournaments from '../locales/en/tournaments.json';
import viTournaments from '../locales/vi/tournaments.json';
import enTryout from '../locales/en/tryout.json';
import viTryout from '../locales/vi/tryout.json';

export const DVA_LANG_STORAGE_KEY = 'dva_lang';
export type SupportedLanguage = 'en' | 'vi';

export const parseSupportedLang = (raw?: string | null): SupportedLanguage | null => {
  const v = (raw || '').trim().toLowerCase();
  return v === 'vi' || v === 'en' ? v : null;
};

// Clear any legacy global localStorage override so language selection stays strictly page-scoped.
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem(DVA_LANG_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in private/sandboxed contexts
  }
}

/**
 * Page-scoped language initializer:
 * Respects `?lang=vi` | `?lang=en` when opening a shared URL directly;
 * otherwise falls back strictly to the current page's own default language
 * without reading global localStorage or previous pages' state.
 */
export const getInitialLang = (fallback: SupportedLanguage = 'en'): SupportedLanguage => {
  if (typeof window === 'undefined') return fallback;
  return parseSupportedLang(new URLSearchParams(window.location.search).get('lang')) ?? fallback;
};

export const syncLangToUrl = (lang: SupportedLanguage): void => {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (params.get('lang') !== lang) {
    params.set('lang', lang);
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}?${params.toString()}${window.location.hash}`
    );
  }
};

/**
 * Updates only the current page's `?lang=` query param for link sharing,
 * without mutating global i18n or localStorage across other routes.
 */
export const setAppLanguage = (lang: SupportedLanguage): void => {
  syncLangToUrl(lang);
};

export const withCurrentLangParam = (rawUrl: string): string => {
  if (typeof window === 'undefined') return rawUrl;
  const active = parseSupportedLang(new URLSearchParams(window.location.search).get('lang'));
  if (!active) return rawUrl;
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (u.origin === window.location.origin && !u.searchParams.has('lang')) {
      u.searchParams.set('lang', active);
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
};

const resources = {
  en: {
    common: enCommon,
    news: enNews,
    tournaments: enTournaments,
    tryout: enTryout,
  },
  vi: {
    common: viCommon,
    news: viNews,
    tournaments: viTournaments,
    tryout: viTryout,
  },
} as const;

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en', 'vi'],
  defaultNS: 'common',
  ns: ['common', 'news', 'tournaments', 'tryout'],
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
