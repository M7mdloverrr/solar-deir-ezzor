"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { canTransition } from "@/lib/orderFlow";
import type { FormResult } from "@/components/admin/ActionForm";

export async function createReturn(_: FormResult, fd: FormData): Promise<FormResult> {
  try {
    const u = await assertStaff("orders");
    const o = await db.order.findUnique({ where: { number: String(fd.get("orderNumber") ?? "").trim() } });
    if (!o) return { error: "a.return.noOrder" };
    if (!["delivered", "delivery_failed", "out_for_delivery"].includes(o.status)) return { error: "a.return.notDelivered" };
    const reason = String(fd.get("reason") ?? "").trim().slice(0, 1000);
    if (!reason) return { error: "c.required" };
    const refundAmount = Math.min(o.total, Math.max(0, Number(fd.get("refundAmount")) || 0));
    const r = await db.returnRequest.create({ data: { orderId: o.id, reason, refundAmount, note: fd.get("restock") === "on" ? "restock" : null } });
    await audit(u.id, "return_create", "return", r.id, { order: o.number, refundAmount });
    revalidatePath("/admin/returns");
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}

/** approve: restock (optional) + order → returned; refund: marks money returned to the customer. */
export async function decideReturn(id: string, decision: "approve" | "reject" | "refund") {
  const u = await assertStaff("orders");
  const r = await db.returnRequest.findUniqueOrThrow({ where: { id }, include: { order: { include: { items: true } } } });
  if (decision === "reject" && r.status === "requested") {
    await db.returnRequest.update({ where: { id }, data: { status: "rejected" } });
  } else if (decision === "approve" && r.status === "requested") {
    const restock = r.note === "restock";
    await db.$transaction(async (tx) => {
      const done = await tx.returnRequest.updateMany({ where: { id, status: "requested" }, data: { status: "approved", restocked: restock } });
      if (done.count !== 1) return;
      if (restock) for (const i of r.order.items) if (i.productId) await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity }, soldCount: { decrement: i.quantity } } });
      if (canTransition(r.order, "returned", "staff")) {
        await tx.order.update({ where: { id: r.orderId }, data: { status: "returned" } });
        await tx.orderEvent.create({ data: { orderId: r.orderId, type: "status", fromStatus: r.order.status, toStatus: "returned", userId: u.id, note: r.reason } });
      }
    });
  } else if (decision === "refund" && r.status === "approved") {
    await db.$transaction([
      db.returnRequest.update({ where: { id }, data: { status: "refunded" } }),
      db.order.update({ where: { id: r.orderId }, data: { paymentStatus: "refunded" } }),
      db.orderEvent.create({ data: { orderId: r.orderId, type: "payment", note: `refund ${r.refundAmount} USD`, userId: u.id } }),
    ]);
  } else return { ok: false, error: "a.badTransition" };
  await audit(u.id, `return_${decision}`, "return", id, { order: r.order.number, refundAmount: r.refundAmount }, decision === "refund");
  revalidatePath("/admin/returns");
  return { ok: true };
}
