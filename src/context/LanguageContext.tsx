import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LanguageCode } from '../../shared/types';
import { TRANSLATIONS, type TranslationStrings } from '../i18n/translations';

const LANG_STORAGE_KEY = 'cropconnect_language';
const ONBOARDED_KEY = 'cropconnect_lang_chosen';

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationStrings;
  needsLanguageSelection: boolean;
  confirmLanguageSelection: (lang: LanguageCode) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): LanguageCode {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang');
    if (paramLang === 'kn-IN' || paramLang === 'hi-IN' || paramLang === 'en-IN') {
      return paramLang;
    }
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'kn-IN' || saved === 'hi-IN' || saved === 'en-IN') {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions
  }
  // Default to Kannada per product specification
  return 'kn-IN';
}

function readNeedsSelection(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return false;
    }
    return window.localStorage.getItem(ONBOARDED_KEY) !== '1';
  } catch {
    return false;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(readInitialLanguage);
  const [needsLanguageSelection, setNeedsLanguageSelection] = useState<boolean>(readNeedsSelection);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage access errors
    }
  }, [language]);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
  };

  const confirmLanguageSelection = (lang: LanguageCode) => {
    setLanguageState(lang);
    setNeedsLanguageSelection(false);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      window.localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // Ignore storage access errors
    }
  };

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: TRANSLATIONS[language],
      needsLanguageSelection,
      confirmLanguageSelection,
    }),
    [language, needsLanguageSelection]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
