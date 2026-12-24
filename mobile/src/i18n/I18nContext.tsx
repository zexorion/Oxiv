import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ar, en, Locale, MobileTranslations } from './translations';

const LOCALE_STORAGE_KEY = 'oxiv_mobile_locale';

interface I18nContextValue {
  locale: Locale;
  isRTL: boolean;
  t: MobileTranslations;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    AsyncStorage.getItem(LOCALE_STORAGE_KEY)
      .then((stored) => {
        if (stored === 'en' || stored === 'ar') {
          setLocaleState(stored);
        }
      })
      .catch(() => {});
  }, []);

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    AsyncStorage.setItem(LOCALE_STORAGE_KEY, loc).catch(() => {});
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'en' ? 'ar' : 'en';
      AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      isRTL: locale === 'ar',
      t: locale === 'ar' ? ar : en,
      setLocale,
      toggleLocale,
    }),
    [locale, setLocale, toggleLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
