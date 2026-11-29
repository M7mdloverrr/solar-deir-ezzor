import "server-only";
import { db } from "./db";

export const PAID = ["approved", "cod_collected"];
export const LOST = ["cancelled", "returned", "payment_rejected"];

export function monthRange(sp: Record<string, string | string[] | undefined>) {
  const now = new Date();
  const from = typeof sp.from === "string" && sp.from ? new Date(sp.from) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = typeof sp.to === "string" && sp.to ? new Date(sp.to + "T23:59:59") : now;
  return { from, to };
}

/** Revenue/cost/profit in USD for paid, not-lost orders; SYP expenses converted with each order-independent current rate. */
export async function financeSummary(from: Date, to: Date, rate: number) {
  const orders = await db.order.findMany({
    where: { createdAt: { gte: from, lte: to }, paymentStatus: { in: PAID }, status: { notIn: LOST } },
    select: { id: true, number: true, createdAt: true, total: true, shippingFee: true, discount: true, paymentMethod: true, items: { select: { quantity: true, unitPrice: true, purchasePrice: true } } },
    orderBy: { createdAt: "asc" },
  });
  const expenses = await db.expense.findMany({ where: { date: { gte: from, lte: to } }, orderBy: { date: "desc" } });
  const refunds = await db.returnRequest.aggregate({ where: { status: "refunded", updatedAt: { gte: from, lte: to } }, _sum: { refundAmount: true } });
  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const cost = orders.reduce((s, o) => s + o.items.reduce((x, i) => x + i.purchasePrice * i.quantity, 0), 0);
  const expenseUsd = expenses.reduce((s, e) => s + (e.currency === "SYP" ? e.amount / rate : e.amount), 0);
  const refund = refunds._sum.refundAmount ?? 0;
  return { orders, expenses, revenue, cost, expenseUsd, refund, profit: revenue - cost - expenseUsd - refund };
}
