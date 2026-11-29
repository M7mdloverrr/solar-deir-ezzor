import "server-only";
import { db } from "./db";
import { nextNumber } from "./counters";
import { getSettings } from "./settings";
import { pickLocale, fmtDate } from "./fmt";
import { renderPdf } from "./pdf";
import { translate, type Locale } from "@/i18n/dict";

export async function ensureInvoice(orderId: string) {
  const existing = await db.invoice.findUnique({ where: { orderId } });
  if (existing) return existing;
  return db.$transaction(async (tx) => {
    const again = await tx.invoice.findUnique({ where: { orderId } });
    if (again) return again;
    return tx.invoice.create({ data: { orderId, number: await nextNumber(tx, "invoice", "INV") } });
  });
}

export async function invoicePdf(orderId: string, locale: Locale, currency: "USD" | "SYP") {
  const inv = await ensureInvoice(orderId);
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  const s = await getSettings();
  const t = (k: string) => translate(locale, k);
  const pdf = await renderPdf({
    kind: "invoice", locale, number: inv.number, orderNumber: o.number, date: fmtDate(inv.issuedAt, locale, false),
    store: { name: pickLocale(s, "storeName", locale), slogan: pickLocale(s, "slogan", locale), phone: s.phone, email: s.email, address: pickLocale(s, "address", locale) },
    customer: { name: o.name, phone: o.phone, address: o.deliveryMethod === "pickup" ? t("co.pickup") : [o.governorate, o.city, o.district, o.address].filter(Boolean).join("، ") },
    meta: [[t("pdf.paidVia"), `${t(`co.${o.paymentMethod}`)} – ${t(`ps.${o.paymentStatus}`)}`], [t("co.delivery"), t(`co.${o.deliveryMethod}`)]],
    lines: o.items.map((i) => ({ name: pickLocale(i, "name", locale), sku: i.sku, qty: i.quantity, unit: i.unitPrice, total: i.lineTotal })),
    subtotal: o.subtotal, shipping: o.shippingFee, discount: o.discount, total: o.total, rate: o.exchangeRate, currency,
    footer: pickLocale(s, "invoiceFooter", locale),
  });
  return { pdf, number: inv.number };
}
