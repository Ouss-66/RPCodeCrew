"use client";

import * as React from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import type { Locale } from "@/types/database";
import { getDictionary, type Dictionary } from "@/i18n";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Dictionary;
}

const LocaleContext = React.createContext<LocaleContextValue | null>(null);

export function useLocale() {
  const ctx = React.useContext(LocaleContext);
  if (!ctx) {
    return {
      locale: "nl" as Locale,
      setLocale: () => {},
      t: getDictionary("nl"),
    };
  }
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState<Locale>("nl");

  React.useEffect(() => {
    const saved = window.localStorage.getItem("studymate-locale");
    if (saved === "nl" || saved === "en") {
      setLocaleState(saved);
    }
  }, []);

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem("studymate-locale", next);
  }, []);

  const value = React.useMemo(
    () => ({
      locale,
      setLocale,
      t: getDictionary(locale),
    }),
    [locale, setLocale]
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <LocaleContext.Provider value={value}>
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          toastOptions={{
            className: "font-sans",
          }}
        />
      </LocaleContext.Provider>
    </ThemeProvider>
  );
}
