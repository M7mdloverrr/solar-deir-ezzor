"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";
import { canTransition, type OrderStatus } from "@/lib/orderFlow";
import { ensureInvoice } from "@/lib/invoice";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<T | ActionResult> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: "c.forbidden" };
    throw e;
  }
}

export async function changeOrderStatus(orderId: string, to: string, note?: string) {
  return guard(async (): Promise<ActionResult> => {
    const u = await assertStaff("orders");
    const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    const chk = canTransition(o, to as OrderStatus, "staff");
    if (!chk.ok) return { ok: false, error: chk.reason === "payment_not_cleared" ? "a.paymentNotApproved" : "a.badTransition" };
    await db.$transaction(async (tx) => {
      const r = await tx.order.updateMany({ where: { id: o.id, status: o.status }, data: { status: to } });
      if (r.count !== 1) throw new Error("concurrent_update");
      // Restock in-stock items on cancellation/return.
      if (to === "cancelled" || to === "returned")
        for (const i of o.items) if (i.productId && !i.preorder) await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity }, soldCount: { decrement: i.quantity } } });
      await tx.orderEvent.create({ data: { orderId: o.id, type: "status", fromStatus: o.status, toStatus: to, note: note?.slice(0, 500) || null, userId: u.id } });
    });
    await audit(u.id, "order_status", "order", o.id, { from: o.status, to });
    if (o.assignedRepId && ["preparing", "ready_to_ship"].includes(to)) await notify({ userId: o.assignedRepId, type: "order_assigned", params: { number: o.number }, link: `/rep/orders/${o.id}` });
    revalidatePath(`/admin/orders/${o.id}`);
    return { ok: true };
  });
}

export async function assignRep(orderId: string, repId: string | null) {
  return guard(async (): Promise<ActionResult> => {
    const u = await assertStaff("orders");
    if (repId && !(await db.user.findFirst({ where: { id: repId, role: "rep", active: true } }))) return { ok: false, error: "c.error" };
    const o = await db.order.update({ where: { id: orderId }, data: { assignedRepId: repId } });
    await db.orderEvent.create({ data: { orderId, type: "assigned", note: repId ? (await db.user.findUnique({ where: { id: repId } }))?.name : "—", userId: u.id } });
    await audit(u.id, "order_assign", "order", orderId, { repId });
    if (repId) await notify({ userId: repId, type: "order_assigned", params: { number: o.number }, link: `/rep/orders/${orderId}` });
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true };
  });
}

export async function addOrderNote(orderId: string, note?: string) {
  return guard(async (): Promise<ActionResult> => {
    const u = await assertStaff("orders");
    if (!note?.trim()) return { ok: false, error: "c.required" };
    await db.orderEvent.create({ data: { orderId, type: "note", note: note.trim().slice(0, 1000), userId: u.id } });
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true };
  });
}

/** Only staff with payments_review may decide. Reps can never reach this (assertStaff rejects role rep). */
export async function reviewReceipt(receiptId: string, decision: "approve" | "reject" | "reupload", note?: string) {
  return guard(async (): Promise<ActionResult> => {
    const u = await assertStaff("payments_review");
    const rc = await db.paymentReceipt.findUniqueOrThrow({ where: { id: receiptId }, include: { order: true } });
    if (rc.status !== "pending") return { ok: false, error: "a.badTransition" };
    const o = rc.order;
    const now = new Date();
    const map = { approve: ["approved", "approved", "payment_approved"], reject: ["rejected", "rejected", "payment_rejected"], reupload: ["reupload_requested", "reupload_requested", "awaiting_payment"] } as const;
    const [rcStatus, payStatus, orderStatus] = map[decision];
    const hasPre = decision === "approve" && (await db.orderItem.count({ where: { orderId: o.id, preorder: true } })) > 0;
    await db.$transaction(async (tx) => {
      await tx.paymentReceipt.update({ where: { id: rc.id }, data: { status: rcStatus, reviewNote: note?.slice(0, 500) || null, reviewedById: u.id, reviewedAt: now } });
      await tx.order.update({ where: { id: o.id }, data: { paymentStatus: payStatus, status: orderStatus, ...(decision === "approve" ? { paymentApprovedAt: now, paymentApprovedById: u.id } : {}) } });
      await tx.orderEvent.create({ data: { orderId: o.id, type: "payment", fromStatus: o.status, toStatus: orderStatus, note: note?.slice(0, 500) || decision, userId: u.id } });
      if (hasPre) await tx.orderEvent.create({ data: { orderId: o.id, type: "note", note: "preorder", userId: u.id } });
    });
    if (decision === "approve") await ensureInvoice(o.id);
    await audit(u.id, `payment_${decision}`, "order", o.id, { receiptId, amount: o.total }, true);
    if (o.assignedRepId && decision === "approve") await notify({ userId: o.assignedRepId, type: "payment_approved", params: { number: o.number }, link: `/rep/orders/${o.id}` });
    revalidatePath(`/admin/orders/${o.id}`);
    revalidatePath(`/admin/payments`);
    return { ok: true };
  });
}

export async function issueInvoice(orderId: string) {
  return guard(async (): Promise<ActionResult> => {
    const u = await assertStaff("orders");
    await ensureInvoice(orderId);
    await audit(u.id, "invoice_issue", "order", orderId);
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true };
  });
}

export async function updateAdminNotes(orderId: string, notes: string) {
  return guard(async (): Promise<ActionResult> => {
    await assertStaff("orders");
    await db.order.update({ where: { id: orderId }, data: { adminNotes: notes.slice(0, 2000) } });
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true };
  });
}
