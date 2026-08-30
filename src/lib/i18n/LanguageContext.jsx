import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import translations from './translations';

const LanguageContext = createContext(null);
const STORAGE_KEY = 'v16_language';

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    if (typeof window === 'undefined') return 'ar';
    return localStorage.getItem(STORAGE_KEY) || 'ar';
  });

  const setLanguage = useCallback((lang) => {
    const next = lang === 'en' ? 'en' : 'ar';
    setLanguageState(next);
    localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  }, [language, setLanguage]);

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const t = useCallback(
    (key, fallback) => {
      const table = translations[language] || translations.ar;
      return table[key] || translations.ar[key] || fallback || key;
    },
    [language],
  );

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = dir;
    root.dataset.language = language;
  }, [language, dir]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      dir,
      isRTL: language === 'ar',
      t,
    }),
    [language, setLanguage, toggleLanguage, dir, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
