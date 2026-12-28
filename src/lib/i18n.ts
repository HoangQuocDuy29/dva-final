import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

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
const readStoredLang = (): SupportedLanguage | null => { try { return parseSupportedLang(window.localStorage.getItem(DVA_LANG_STORAGE_KEY)); } catch { return null; } };
const writeStoredLang = (lang: SupportedLanguage): void => { try { window.localStorage.setItem(DVA_LANG_STORAGE_KEY, lang); } catch {} };

export const getInitialLang = (fallback: SupportedLanguage = 'en'): SupportedLanguage => {
  if (typeof window === 'undefined') return fallback;
  const urlLang = parseSupportedLang(new URLSearchParams(window.location.search).get('lang'));
  if (urlLang) { writeStoredLang(urlLang); return urlLang; }
  return readStoredLang() ?? fallback;
};

export const syncLangToUrl = (lang: SupportedLanguage): void => {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (params.get('lang') !== lang) {
    params.set('lang', lang);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${params.toString()}${window.location.hash}`);
  }
};

export const setAppLanguage = (lang: SupportedLanguage): void => {
  writeStoredLang(lang);
  syncLangToUrl(lang);
  if ((i18n.resolvedLanguage || i18n.language || '').toLowerCase() !== lang) void i18n.changeLanguage(lang);
};

export const withCurrentLangParam = (rawUrl: string): string => {
  if (typeof window === 'undefined') return rawUrl;
  const active = parseSupportedLang(new URLSearchParams(window.location.search).get('lang')) ?? readStoredLang();
  if (!active) return rawUrl;
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (u.origin === window.location.origin && !u.searchParams.has('lang')) u.searchParams.set('lang', active);
    return u.toString();
  } catch { return rawUrl; }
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

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: getInitialLang('en'),
    fallbackLng: 'en',
    supportedLngs: ['en', 'vi'],
    defaultNS: 'common',
    ns: ['common', 'news', 'tournaments', 'tryout'],
    detection: {
      // English-first policy: initialize to 'en' by default and only persist explicit selection.
      order: ['localStorage'],
      lookupLocalStorage: DVA_LANG_STORAGE_KEY,
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  });

i18n.on('languageChanged', (lng) => {
  const resolved: SupportedLanguage = lng?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
  try { window.localStorage.setItem(DVA_LANG_STORAGE_KEY, resolved); } catch {}
  syncLangToUrl(resolved);
});

export default i18n;
