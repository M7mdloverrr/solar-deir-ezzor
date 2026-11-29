import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPerm } from "@/lib/permissions";
import { renderPdf } from "@/lib/pdf";
import { getSettings } from "@/lib/settings";
import { fmtDate, pickLocale } from "@/lib/fmt";
import { getPrefs } from "@/i18n/server";
import { LOCALES, translate, type Locale } from "@/i18n/dict";

export async function GET(req: Request, ctx: RouteContext<"/api/quote/[number]">) {
  const { number } = await ctx.params;
  const url = new URL(req.url);
  const user = await getUser();
  if (!user || !["admin", "staff"].includes(user.role) || !hasPerm(user, "orders")) return new Response("Forbidden", { status: 403 });
  const q = await db.quote.findUnique({ where: { number: decodeURIComponent(number) } });
  if (!q) return new Response("Not found", { status: 404 });
  const prefs = await getPrefs();
  const lang = url.searchParams.get("lang") as Locale | null;
  const locale = lang && LOCALES.includes(lang) ? lang : prefs.locale;
  const currency = url.searchParams.get("cur") === "SYP" ? "SYP" : "USD";
  const s = await getSettings();
  const items = JSON.parse(q.items) as { sku: string; nameAr: string; nameEn: string; nameDe: string; unitPrice: number; quantity: number }[];
  const subtotal = items.reduce((a, i) => a + i.unitPrice * i.quantity, 0);
  const pdf = await renderPdf({
    kind: "quote", locale, number: q.number, date: fmtDate(q.createdAt, locale, false), validUntil: q.validUntil ? fmtDate(q.validUntil, locale, false) : undefined,
    store: { name: pickLocale(s, "storeName", locale), slogan: pickLocale(s, "slogan", locale), phone: s.phone, email: s.email, address: pickLocale(s, "address", locale) },
    customer: { name: q.name, phone: q.phone, address: "" }, meta: [],
    lines: items.map((i) => ({ name: pickLocale(i, "name", locale), sku: i.sku, qty: i.quantity, unit: i.unitPrice, total: i.unitPrice * i.quantity })),
    subtotal, shipping: q.shippingFee, discount: q.discount, total: q.total, rate: q.exchangeRate, currency, notes: q.notes ?? undefined,
    footer: translate(locale, "pdf.quoteNote"),
  });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${q.number}.pdf"`, "Cache-Control": "private, no-store" } });
}
