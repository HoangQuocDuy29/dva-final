import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TFunction } from 'i18next';
import i18n, { parseSupportedLang, setAppLanguage, SupportedLanguage } from '../../lib/i18n';

const SESSION_KEY = 'dva_tournament_lang';

const saveSessionLang = (lang: SupportedLanguage) => {
  try {
    window.sessionStorage.setItem(SESSION_KEY, lang);
  } catch { /* ignore private mode */ }
};

const readInitialTournamentLang = (): SupportedLanguage => {
  if (typeof window === 'undefined') return 'en';
  const fromUrl = parseSupportedLang(new URLSearchParams(window.location.search).get('lang'));
  if (fromUrl) return fromUrl;
  try {
    return parseSupportedLang(window.sessionStorage.getItem(SESSION_KEY)) ?? 'en';
  } catch {
    return 'en';
  }
};

export interface TournamentLangContextValue {
  lang: SupportedLanguage;
  isVi: boolean;
  setLang: (next: SupportedLanguage) => void;
  t: TFunction<'tournaments'>;
  tr: (vi: string, en: string) => string;
  withLang: (path: string) => string;
}

const TournamentLangContext = createContext<TournamentLangContextValue>({
  lang: 'en',
  isVi: false,
  setLang: () => undefined,
  t: i18n.getFixedT('en', 'tournaments'),
  tr: (_vi, en) => en,
  withLang: (p) => p,
});

export const TournamentLangProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [searchParams] = useSearchParams();
  const [lang, setLangState] = useState<SupportedLanguage>(readInitialTournamentLang);
  const urlLangParam = searchParams.get('lang');

  useEffect(() => {
    const urlLang = parseSupportedLang(urlLangParam);
    if (urlLang) {
      setLangState(urlLang);
      saveSessionLang(urlLang);
    }
  }, [urlLangParam]);

  const setLang = useCallback((next: SupportedLanguage) => {
    setLangState((prev) => (prev === next ? prev : next));
    saveSessionLang(next);
    setAppLanguage(next);
  }, []);

  const isVi = lang === 'vi';
  const t = useMemo(() => i18n.getFixedT(lang, 'tournaments'), [lang]);
  const tr = useCallback((vi: string, en: string) => (isVi ? vi : en), [isVi]);

  const withLang = useCallback(
    (rawPath: string) => {
      if (!rawPath) return rawPath;
      const hasUrlLang =
        typeof window !== 'undefined' &&
        Boolean(parseSupportedLang(new URLSearchParams(window.location.search).get('lang')));
      if (!isVi && !hasUrlLang) return rawPath;
      const [beforeHash, hashPart] = rawPath.split('#');
      const [pathname, queryPart] = beforeHash.split('?');
      const sp = new URLSearchParams(queryPart || '');
      sp.set('lang', lang);
      return `${pathname}?${sp.toString()}${hashPart ? `#${hashPart}` : ''}`;
    },
    [lang, isVi]
  );

  const value = useMemo(
    () => ({ lang, isVi, setLang, t, tr, withLang }),
    [lang, isVi, setLang, t, tr, withLang]
  );

  return <TournamentLangContext.Provider value={value}>{children}</TournamentLangContext.Provider>;
};

export const useTournamentLang = (): TournamentLangContextValue => useContext(TournamentLangContext);
