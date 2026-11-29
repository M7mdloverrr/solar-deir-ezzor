const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (c) => {
    const i = AR_DIGITS.indexOf(c);
    return String(i >= 0 ? i : FA_DIGITS.indexOf(c));
  });
}

/** Normalizes a phone number to international digits (no +). Syrian local numbers become 963…. */
export function normalizePhone(raw: string): string {
  let d = toLatinDigits(raw || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("09") && d.length === 10) d = "963" + d.slice(1);
  else if (d.startsWith("9") && d.length === 9) d = "963" + d;
  return d.replace(/\D/g, "");
}

export function isValidPhone(raw: string): boolean {
  const d = normalizePhone(raw);
  return d.length >= 9 && d.length <= 15;
}

export function displayPhone(d: string): string {
  return d ? "+" + d : "";
}

export function waLink(phoneDigits: string, text?: string): string {
  const p = normalizePhone(phoneDigits);
  return `https://wa.me/${p}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
