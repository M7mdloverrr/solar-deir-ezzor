"use client";
import { createContext, useCallback, useContext } from "react";

type Ctx = { locale: string; dir: "rtl" | "ltr"; currency: "USD" | "SYP"; rate: number; messages: Record<string, string> };
const I18nCtx = createContext<Ctx>({ locale: "ar", dir: "rtl", currency: "USD", rate: 13000, messages: {} });

export function I18nProvider({ value, children }: { value: Ctx; children: React.ReactNode }) {
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const c = useContext(I18nCtx);
  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      let s = c.messages[key] ?? key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [c.messages]
  );
  return { ...c, t };
}
