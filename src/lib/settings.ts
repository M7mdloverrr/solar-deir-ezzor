import "server-only";
import { cache } from "react";
import { db } from "./db";

export const DEFAULT_SETTINGS = {
  storeNameAr: "الطاقة والكهرباء - دير الزور",
  storeNameEn: "SOLAR DEIR EZZOR",
  storeNameDe: "SOLAR DEIR EZZOR",
  sloganAr: "طاقة لمستقبل أفضل",
  sloganEn: "Energy for a better future",
  sloganDe: "Energie für eine bessere Zukunft",
  whatsapp: "491782379499",
  phone: "+49 178 2379499",
  email: "mazin119891@gmail.com",
  addressAr: "دير الزور - سوريا",
  addressEn: "Deir Ezzor, Syria",
  addressDe: "Deir Ezzor, Syrien",
  facebook: "",
  instagram: "",
  pickupAddressAr: "مستودع الشركة - دير الزور",
  pickupAddressEn: "Company warehouse – Deir Ezzor",
  pickupAddressDe: "Firmenlager – Deir Ezzor",
  shippingInfoAr: "توصيل داخل مدينة دير الزور خلال 24-48 ساعة، وشحن إلى المحافظات المتاحة.",
  shippingInfoEn: "Delivery within Deir Ezzor city in 24–48 hours; shipping to available governorates.",
  shippingInfoDe: "Lieferung in Deir Ezzor innerhalb von 24–48 Stunden; Versand in verfügbare Gouvernements.",
  warrantyInfoAr: "جميع المنتجات أصلية مع كفالة حسب الشركة المصنعة.",
  warrantyInfoEn: "All products are genuine with manufacturer warranty.",
  warrantyInfoDe: "Alle Produkte sind Originalware mit Herstellergarantie.",
  aboutShortAr: "نوفر منتجات الطاقة الشمسية والمواد الكهربائية وخدمات التركيب والصيانة في دير الزور.",
  aboutShortEn: "We supply solar energy products, electrical materials and installation & maintenance services in Deir Ezzor.",
  aboutShortDe: "Wir liefern Solarprodukte, Elektromaterial sowie Installation und Wartung in Deir Ezzor.",
  defaultTheme: "light",
  defaultLocale: "ar",
  enabledLocales: "ar,en,de",
  codEnabled: "true",
  shamCashEnabled: "true",
  homeDeliveryEnabled: "true",
  pickupEnabled: "true",
  shippingEnabled: "true",
  lowStockAlerts: "true",
  invoiceFooterAr: "شكراً لتعاملكم معنا",
  invoiceFooterEn: "Thank you for your business",
  invoiceFooterDe: "Vielen Dank für Ihren Einkauf",
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.setting.findMany();
  const s = { ...DEFAULT_SETTINGS } as Record<string, string>;
  for (const r of rows) if (r.key in s) s[r.key] = r.value;
  return s as Settings;
});

export const getRate = cache(async (): Promise<number> => {
  const r = await db.exchangeRate.findFirst({ orderBy: { createdAt: "desc" } });
  return r?.sypPerUsd ?? 13000;
});

export function localized<T extends Record<string, unknown>>(obj: T, base: string, locale: string): string {
  const k = base + (locale === "en" ? "En" : locale === "de" ? "De" : "Ar");
  const v = obj[k] as string | undefined;
  return v || (obj[base + "Ar"] as string) || (obj[base + "En"] as string) || "";
}
