import "server-only";
import { Prisma } from "@prisma/client";
import { timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { nextNumber, randomToken } from "./counters";
import { effectivePrice, round2 } from "./money";
import { normalizePhone, isValidPhone } from "./phone";
import { getRate, getSettings } from "./settings";
import { notify } from "./audit";

export type CheckoutInput = {
  idempotencyKey: string;
  lines: { id: string; qty: number }[];
  name: string;
  phone: string;
  governorate?: string;
  city?: string;
  district?: string;
  address?: string;
  notes?: string;
  deliveryMethod: "home_delivery" | "pickup" | "shipping";
  zoneId?: string;
  paymentMethod: "sham_cash" | "cod";
  locale?: string;
};

export class CheckoutError extends Error {
  constructor(public code: string, public params?: Record<string, string>) {
    super(code);
  }
}

/** Upserts the permanent customer record by normalized phone. Never returns another customer's data to the client. */
async function upsertCustomer(tx: Prisma.TransactionClient, phone: string, data: { name: string; governorate?: string; city?: string; district?: string; address?: string }, userCustomerId?: string | null) {
  if (userCustomerId) return tx.customer.update({ where: { id: userCustomerId }, data: { ...data } });
  const existing = await tx.customer.findUnique({ where: { phone } });
  if (existing) return tx.customer.update({ where: { id: existing.id }, data: { governorate: data.governorate || existing.governorate, city: data.city || existing.city, district: data.district || existing.district, address: data.address || existing.address } });
  return tx.customer.create({ data: { phone, ...data } });
}

export async function placeOrder(input: CheckoutInput, opts: { userCustomerId?: string | null; source?: string; createdById?: string; quote?: { id: string; prices: Record<string, number>; shippingFee: number; discount: number } } = {}) {
  const key = String(input.idempotencyKey || "").slice(0, 100);
  if (key.length < 8) throw new CheckoutError("bad_request");
  const prior = await db.order.findUnique({ where: { idempotencyKey: key }, select: { number: true, accessToken: true } });
  if (prior) return prior;

  const name = input.name?.trim().slice(0, 120);
  if (!name) throw new CheckoutError("c.required");
  if (!isValidPhone(input.phone)) throw new CheckoutError("co.invalidPhone");
  const phone = normalizePhone(input.phone);
  const lines = (input.lines || []).filter((l) => l && typeof l.id === "string" && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 999);
  if (!lines.length) throw new CheckoutError("cart.empty");

  const s = await getSettings();
  if (input.paymentMethod === "cod" && s.codEnabled !== "true") throw new CheckoutError("bad_request");
  if (input.paymentMethod === "sham_cash" && s.shamCashEnabled !== "true") throw new CheckoutError("bad_request");
  if (!["sham_cash", "cod"].includes(input.paymentMethod)) throw new CheckoutError("bad_request");
  if (!["home_delivery", "pickup", "shipping"].includes(input.deliveryMethod)) throw new CheckoutError("bad_request");
  const enabled = { home_delivery: s.homeDeliveryEnabled, pickup: s.pickupEnabled, shipping: s.shippingEnabled }[input.deliveryMethod];
  if (enabled !== "true") throw new CheckoutError("bad_request");

  let shippingFee = 0;
  let governorate = input.governorate?.trim();
  if (input.deliveryMethod !== "pickup") {
    const zone = input.zoneId ? await db.shippingZone.findFirst({ where: { id: input.zoneId, active: true } }) : null;
    const price = zone ? (input.deliveryMethod === "home_delivery" ? zone.homeDeliveryPrice : zone.shippingPrice) : null;
    if (!zone || price == null) throw new CheckoutError("co.noZone");
    if (!input.address?.trim()) throw new CheckoutError("c.required");
    shippingFee = opts.quote ? opts.quote.shippingFee : price;
    governorate = zone.governorateAr;
  }
  const account = input.paymentMethod === "sham_cash" ? await db.paymentAccount.findFirst({ where: { active: true }, orderBy: { sortOrder: "asc" } }) : null;
  if (input.paymentMethod === "sham_cash" && !account) throw new CheckoutError("co.noPaymentAccount");
  const rate = await getRate();

  try {
    const order = await db.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: lines.map((l) => l.id) }, active: true } });
      const map = new Map(products.map((p) => [p.id, p]));
      const items: Prisma.OrderItemCreateWithoutOrderInput[] = [];
      let hasPreorder = false;
      for (const l of lines) {
        const p = map.get(l.id);
        if (!p || (p.availability !== "in_stock" && p.availability !== "preorder")) throw new CheckoutError("cart.unavailable");
        const pre = p.availability === "preorder" || p.stock < l.qty;
        if (p.availability === "in_stock" && p.stock < l.qty) throw new CheckoutError("co.stockError", { name: p.nameAr });
        if (p.availability === "in_stock") {
          const r = await tx.product.updateMany({ where: { id: p.id, stock: { gte: l.qty } }, data: { stock: { decrement: l.qty }, soldCount: { increment: l.qty } } });
          if (r.count !== 1) throw new CheckoutError("co.stockError", { name: p.nameAr });
        } else {
          await tx.product.update({ where: { id: p.id }, data: { soldCount: { increment: l.qty } } });
        }
        hasPreorder ||= pre;
        const unit = opts.quote?.prices[p.id] ?? effectivePrice(p);
        items.push({ product: { connect: { id: p.id } }, sku: p.sku, nameAr: p.nameAr, nameEn: p.nameEn, nameDe: p.nameDe, unitPrice: unit, purchasePrice: p.purchasePrice, quantity: l.qty, lineTotal: round2(unit * l.qty), preorder: pre });
      }
      const subtotal = round2(items.reduce((a, i) => a + (i.lineTotal as number), 0));
      const discount = round2(Math.min(opts.quote?.discount ?? 0, subtotal));
      const total = round2(subtotal + shippingFee - discount);
      const customer = await upsertCustomer(tx, phone, { name, governorate, city: input.city?.trim(), district: input.district?.trim(), address: input.address?.trim() }, opts.userCustomerId);
      const number = await nextNumber(tx, "order", "SDZ");
      const cod = input.paymentMethod === "cod";
      const status = cod ? (hasPreorder ? "preorder" : "cod") : "awaiting_payment";
      return tx.order.create({
        data: {
          number, accessToken: randomToken(), idempotencyKey: key, source: opts.source ?? "web", customerId: customer.id,
          name, phone, governorate, city: input.city?.trim(), district: input.district?.trim(), address: input.address?.trim(), deliveryNotes: input.notes?.trim().slice(0, 1000),
          deliveryMethod: input.deliveryMethod, shippingZoneId: input.deliveryMethod === "pickup" ? null : input.zoneId,
          paymentMethod: input.paymentMethod, paymentAccountId: account?.id, status, paymentStatus: cod ? "cod_pending" : "awaiting_payment",
          subtotal, shippingFee, discount, total, exchangeRate: rate, totalSyp: Math.round(total * rate), locale: input.locale || "ar",
          items: { create: items },
          events: { create: [{ type: "created", toStatus: status, userId: opts.createdById ?? null }] },
        },
        select: { id: true, number: true, accessToken: true },
      }).then(async (o) => {
        if (opts.quote) {
          const q = await tx.quote.updateMany({ where: { id: opts.quote.id, convertedOrderId: null }, data: { status: "converted", convertedOrderId: o.id } });
          if (q.count !== 1) throw new CheckoutError("a.quote.already");
        }
        return o;
      });
    });
    await notify({ audience: "admins", type: "order_new", params: { number: order.number }, link: `/admin/orders/${order.id}` });
    const low = await db.product.findMany({ where: { id: { in: lines.map((l) => l.id) }, availability: "in_stock" }, select: { nameAr: true, stock: true, lowStockThreshold: true } });
    if (s.lowStockAlerts === "true") for (const p of low) if (p.stock <= p.lowStockThreshold) await notify({ audience: "admins", type: "low_stock", params: { name: p.nameAr, stock: p.stock }, link: "/admin/products?low=1" });
    return { number: order.number, accessToken: order.accessToken };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await db.order.findUnique({ where: { idempotencyKey: key }, select: { number: true, accessToken: true } });
      if (again) return again;
    }
    throw e;
  }
}

/** Loads an order for a customer: either by secret token or by the logged-in owner. */
export async function loadOrderForViewer(number: string, token: string | undefined, userCustomerId: string | null | undefined) {
  const o = await db.order.findUnique({
    where: { number },
    include: {
      items: true,
      events: { orderBy: { createdAt: "asc" } },
      receipts: { orderBy: { createdAt: "desc" }, select: { id: true, status: true, reviewNote: true, createdAt: true, transferNumber: true } },
      paymentAccount: true,
      invoice: true,
    },
  });
  if (!o) return null;
  const tokenOk = !!token && token.length === o.accessToken.length && cryptoEqual(token, o.accessToken);
  if (!tokenOk && !(userCustomerId && userCustomerId === o.customerId)) return null;
  return o;
}

function cryptoEqual(a: string, b: string) {
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
