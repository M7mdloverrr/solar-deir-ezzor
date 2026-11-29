import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { LOCALES, RTL, translate, dict, type Locale } from "./dict";
import { adminDict } from "./admin";
import { getSettings } from "@/lib/settings";

export type Theme = "light" | "dark" | "solar";
export const THEMES: Theme[] = ["light", "dark", "solar"];

export const getPrefs = cache(async () => {
  const jar = await cookies();
  const l = jar.get("lang")?.value as Locale | undefined;
  const th = jar.get("theme")?.value as Theme | undefined;
  const cur = jar.get("cur")?.value === "SYP" ? "SYP" : "USD";
  const def = (await getSettings()).defaultLocale as Locale;
  const locale: Locale = l && LOCALES.includes(l) ? l : LOCALES.includes(def) ? def : "ar";
  return { locale, theme: th && THEMES.includes(th) ? th : null, currency: cur as "USD" | "SYP", dir: (RTL[locale] ? "rtl" : "ltr") as "rtl" | "ltr" };
});

export async function getT() {
  const { locale } = await getPrefs();
  return (key: string, params?: Record<string, string | number>) => translate(locale, key, params);
}

/** Flat key→string map for the current locale, passed once to client components. */
export function clientMessages(locale: Locale) {
  const idx = LOCALES.indexOf(locale);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(dict as Record<string, readonly string[]>)) out[k] = v[idx];
  for (const [k, v] of Object.entries(adminDict as Record<string, readonly string[]>)) out[k] = v[idx];
  return out;
}
