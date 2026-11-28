"use client";

import * as React from "react";
import en from "@/locales/en.json";
import pl from "@/locales/pl.json";

export type Locale = "en" | "pl";
export type TranslationKey = keyof typeof en;

const dictionaries: Record<Locale, Record<TranslationKey, string>> = { en, pl };
const STORAGE_KEY = "green-charging-locale";

const errorKeys: Record<string, TranslationKey> = {
  VALIDATION_ERROR: "errorVALIDATION_ERROR",
  CHARGER_NOT_FOUND: "errorCHARGER_NOT_FOUND",
  CHARGER_BUSY: "errorCHARGER_BUSY",
  RESERVATION_NOT_FOUND: "errorRESERVATION_NOT_FOUND",
  UPSTREAM_UNAVAILABLE: "errorUPSTREAM_UNAVAILABLE",
  NO_COMPLETE_WINDOW: "errorNO_COMPLETE_WINDOW",
};

const listeners = new Set<() => void>();
let currentLocale: Locale = "en";
let ready = false;

function initLocale() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  const browser: Locale = navigator.language.toLowerCase().startsWith("pl")
    ? "pl"
    : "en";
  currentLocale = stored === "pl" || stored === "en" ? stored : browser;
}

function subscribeLocale(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getLocale() {
  initLocale();
  return currentLocale;
}

function setLocale(locale: Locale) {
  initLocale();
  currentLocale = locale;
  window.localStorage.setItem(STORAGE_KEY, locale);
  for (const listener of listeners) listener();
}

type I18n = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  intlLocale: string;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
};

const I18nContext = React.createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = React.useSyncExternalStore(
    subscribeLocale,
    getLocale,
    () => "en" as Locale,
  );

  React.useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = React.useMemo<I18n>(
    () => ({
      locale,
      setLocale,
      intlLocale: locale === "pl" ? "pl-PL" : "en-GB",
      t: (key, vars) => {
        let text = dictionaries[locale][key] ?? key;
        for (const [name, replacement] of Object.entries(vars ?? {})) {
          text = text.replaceAll(`{${name}}`, String(replacement));
        }
        return text;
      },
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = React.useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}

export function errorKey(code: string | undefined): TranslationKey {
  return (code && errorKeys[code]) || "errorUNKNOWN";
}

export function useErrorMessage(code: string | undefined): string {
  const { t } = useI18n();
  return t(errorKey(code));
}
