export type Currency = "USD" | "SYP";

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function effectivePrice(p: { price: number; discountPrice: number | null; discountEndsAt?: Date | string | null }) {
  if (p.discountPrice != null && p.discountPrice > 0 && p.discountPrice < p.price) {
    if (!p.discountEndsAt || new Date(p.discountEndsAt) > new Date()) return p.discountPrice;
  }
  return p.price;
}

export function hasDiscount(p: { price: number; discountPrice: number | null; discountEndsAt?: Date | string | null }) {
  return effectivePrice(p) < p.price;
}

export function formatMoney(usd: number, currency: Currency, rate: number, locale = "ar") {
  const loc = locale === "ar" ? "ar-SY-u-nu-latn" : locale === "de" ? "de-DE" : "en-US";
  if (currency === "SYP") {
    const v = Math.round(usd * rate);
    return new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }).format(v) + (locale === "ar" ? " ل.س" : " SYP");
  }
  const frac = { minimumFractionDigits: Number.isInteger(round2(usd)) ? 0 : 2, maximumFractionDigits: 2 };
  // "US$" splits visually in RTL text; Arabic uses a plain trailing "$".
  if (locale === "ar") return new Intl.NumberFormat(loc, frac).format(usd) + " $";
  return new Intl.NumberFormat(loc, { style: "currency", currency: "USD", ...frac }).format(usd);
}

export function formatAmount(amount: number, currency: Currency, locale = "ar") {
  const loc = locale === "ar" ? "ar-SY-u-nu-latn" : locale === "de" ? "de-DE" : "en-US";
  if (currency === "SYP") return new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }).format(amount) + (locale === "ar" ? " ل.س" : " SYP");
  if (locale === "ar") return new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(amount) + " $";
  return new Intl.NumberFormat(loc, { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(amount);
}
