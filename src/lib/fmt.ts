import { formatMoney, type Currency } from "./money";
export { formatMoney };
export function fmtDate(d: Date | string | null | undefined, locale: string, withTime = true) {
  if (!d) return "";
  const loc = locale === "ar" ? "ar-SY-u-nu-latn" : locale === "de" ? "de-DE" : "en-GB";
  return new Intl.DateTimeFormat(loc, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(new Date(d));
}
export function money(usd: number, cur: Currency, rate: number, locale: string) {
  return formatMoney(usd, cur, rate, locale);
}
export function pickLocale<T extends Record<string, unknown>>(o: T, base: string, locale: string) {
  const k = base + (locale === "en" ? "En" : locale === "de" ? "De" : "Ar");
  return ((o[k] as string) || (o[base + "Ar"] as string) || "") as string;
}
