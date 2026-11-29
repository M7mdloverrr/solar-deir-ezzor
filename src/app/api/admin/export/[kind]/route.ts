import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { hasPerm, type Permission } from "@/lib/permissions";
import { toCsv } from "@/lib/csv";
import { financeSummary, monthRange } from "@/lib/finance";
import { getRate } from "@/lib/settings";
import { audit } from "@/lib/audit";

const PERM: Record<string, Permission> = { products: "products", orders: "orders", customers: "customers", finance: "finance" };

export async function GET(req: Request, ctx: RouteContext<"/api/admin/export/[kind]">) {
  const { kind } = await ctx.params;
  const u = await getUser();
  const perm = PERM[kind];
  if (!perm) return new Response("Not found", { status: 404 });
  if (!u || !["admin", "staff"].includes(u.role) || !(hasPerm(u, perm) || hasPerm(u, "reports"))) return new Response("Forbidden", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  let csv: string;
  if (kind === "products") {
    const rows = await db.product.findMany({ include: { category: true, brand: true }, orderBy: { createdAt: "desc" } });
    csv = toCsv(["SKU", "name_ar", "name_en", "name_de", "category", "brand", "model", "purchase_usd", "price_usd", "discount_price_usd", "stock", "availability", "warranty_ar", "active"],
      rows.map((p) => [p.sku, p.nameAr, p.nameEn, p.nameDe, p.category?.nameEn, p.brand?.name, p.model, p.purchasePrice, p.price, p.discountPrice, p.stock, p.availability, p.warrantyAr, p.active]));
  } else if (kind === "orders") {
    const rows = await db.order.findMany({ include: { assignedRep: { select: { name: true } }, items: true }, orderBy: { createdAt: "desc" } });
    csv = toCsv(["number", "date", "customer", "phone", "governorate", "city", "address", "delivery", "payment_method", "payment_status", "status", "items", "subtotal_usd", "shipping_usd", "discount_usd", "total_usd", "rate", "total_syp", "rep"],
      rows.map((o) => [o.number, o.createdAt, o.name, o.phone, o.governorate, o.city, o.address, o.deliveryMethod, o.paymentMethod, o.paymentStatus, o.status, o.items.map((i) => `${i.sku} x${i.quantity}`).join(" | "), o.subtotal, o.shippingFee, o.discount, o.total, o.exchangeRate, o.totalSyp, o.assignedRep?.name]));
  } else if (kind === "customers") {
    const rows = await db.customer.findMany({ include: { _count: { select: { orders: true } }, user: { select: { username: true } } }, orderBy: { createdAt: "desc" } });
    csv = toCsv(["name", "phone", "governorate", "city", "address", "orders", "login", "created"], rows.map((c) => [c.name, c.phone, c.governorate, c.city, c.address, c._count.orders, c.user?.username, c.createdAt]));
  } else {
    const { from, to } = monthRange(sp);
    const f = await financeSummary(from, to, await getRate());
    csv = toCsv(["type", "date", "ref", "revenue_usd", "cost_usd", "expense", "currency", "note"], [
      ...f.orders.map((o) => ["order", o.createdAt, o.number, o.total, o.items.reduce((x, i) => x + i.purchasePrice * i.quantity, 0), "", "USD", o.paymentMethod]),
      ...f.expenses.map((e) => ["expense", e.date, e.category, "", "", e.amount, e.currency, e.note]),
      ["total", "", "", f.revenue, f.cost, f.expenseUsd, "USD", `refunds=${f.refund}; profit=${f.profit}`],
    ]);
  }
  await audit(u.id, "export", kind, null, sp);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
