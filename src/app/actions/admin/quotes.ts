"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { nextNumber } from "@/lib/counters";
import { getRate } from "@/lib/settings";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { placeOrder, CheckoutError } from "@/lib/orders";
import type { FormResult } from "@/components/admin/ActionForm";

type QItem = { productId: string; sku: string; nameAr: string; nameEn: string; nameDe: string; unitPrice: number; quantity: number };
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function createQuote(_: FormResult, fd: FormData): Promise<FormResult> {
  let id: string;
  try {
    const u = await assertStaff("orders");
    const name = String(fd.get("name") ?? "").trim().slice(0, 120);
    const phoneRaw = String(fd.get("phone") ?? "");
    if (!name) return { error: "c.required" };
    if (!isValidPhone(phoneRaw)) return { error: "co.invalidPhone" };
    const raw = JSON.parse(String(fd.get("items") || "[]")) as { productId: string; quantity: number; unitPrice: number }[];
    const products = await db.product.findMany({ where: { id: { in: raw.map((r) => r.productId) } } });
    const items: QItem[] = raw.flatMap((r) => {
      const p = products.find((x) => x.id === r.productId);
      const q = Math.floor(Number(r.quantity)), price = Number(r.unitPrice);
      return p && q > 0 && q <= 9999 && price >= 0 && Number.isFinite(price) ? [{ productId: p.id, sku: p.sku, nameAr: p.nameAr, nameEn: p.nameEn, nameDe: p.nameDe, unitPrice: r2(price), quantity: q }] : [];
    });
    if (!items.length) return { error: "a.quote.noItems" };
    const shippingFee = Math.max(0, Number(fd.get("shippingFee")) || 0);
    const subtotal = r2(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
    const discount = Math.min(subtotal, Math.max(0, Number(fd.get("discount")) || 0));
    const phone = normalizePhone(phoneRaw);
    const customer = await db.customer.findUnique({ where: { phone } });
    const vu = String(fd.get("validUntil") ?? "");
    const rate = await getRate();
    const q = await db.$transaction(async (tx) => tx.quote.create({ data: {
      number: await nextNumber(tx, "quote", "QT"), customerId: customer?.id, name, phone, items: JSON.stringify(items), shippingFee, discount,
      total: r2(subtotal + shippingFee - discount), exchangeRate: rate, notes: String(fd.get("notes") ?? "").slice(0, 2000) || null,
      validUntil: vu ? new Date(vu + "T23:59:59") : null, createdById: u.id } }));
    await audit(u.id, "quote_create", "quote", q.id, { number: q.number, total: q.total });
    id = q.id;
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    if (e instanceof SyntaxError) return { error: "c.error" };
    throw e;
  }
  redirect(`/admin/quotes/${id}`);
}

export async function setQuoteStatus(id: string, status: "sent" | "accepted" | "expired") {
  const u = await assertStaff("orders");
  await db.quote.updateMany({ where: { id, convertedOrderId: null }, data: { status } });
  await audit(u.id, "quote_status", "quote", id, { status });
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true };
}

export async function convertQuote(id: string, _: FormResult, fd: FormData): Promise<FormResult> {
  let orderId: string;
  try {
    const u = await assertStaff("orders");
    const q = await db.quote.findUniqueOrThrow({ where: { id } });
    if (q.convertedOrderId) return { error: "a.quote.already" };
    const items = JSON.parse(q.items) as QItem[];
    const deliveryMethod = String(fd.get("deliveryMethod")) as "home_delivery" | "pickup" | "shipping";
    const res = await placeOrder({
      idempotencyKey: "quote-" + q.id, lines: items.map((i) => ({ id: i.productId, qty: i.quantity })), name: q.name, phone: q.phone,
      governorate: String(fd.get("governorate") ?? ""), city: String(fd.get("city") ?? ""), district: String(fd.get("district") ?? ""), address: String(fd.get("address") ?? ""),
      notes: q.notes ?? undefined, deliveryMethod, zoneId: String(fd.get("zoneId") ?? "") || undefined, paymentMethod: fd.get("paymentMethod") === "sham_cash" ? "sham_cash" : "cod",
    }, { source: "quote", createdById: u.id, userCustomerId: q.customerId, quote: { id: q.id, prices: Object.fromEntries(items.map((i) => [i.productId, i.unitPrice])), shippingFee: q.shippingFee, discount: q.discount } });
    const o = await db.order.findUniqueOrThrow({ where: { number: res.number }, select: { id: true } });
    await audit(u.id, "quote_convert", "quote", q.id, { order: res.number }, true);
    orderId = o.id;
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    if (e instanceof CheckoutError) return { error: e.code };
    throw e;
  }
  redirect(`/admin/orders/${orderId}`);
}

