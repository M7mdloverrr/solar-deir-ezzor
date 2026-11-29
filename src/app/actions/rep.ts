"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertRep, AuthError } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { audit, notify } from "@/lib/audit";
import { canTransition, type OrderStatus } from "@/lib/orderFlow";
import { fileOrNull, saveImage, UploadError } from "@/lib/storage";
import type { FormResult } from "@/components/admin/ActionForm";

/** Every rep action re-checks role and that the order is assigned to this rep. Reps never touch prices or payment review. */
async function mine(orderId: string) {
  const u = await assertRep();
  const o = await db.order.findFirst({ where: { id: orderId, assignedRepId: u.id }, include: { collections: true } });
  if (!o) throw new AuthError("not_assigned");
  return { u, o };
}
async function wrap(fn: () => Promise<FormResult>): Promise<FormResult> {
  try { return await fn(); } catch (e) {
    if (e instanceof AuthError) return { error: e.message === "not_assigned" ? "r.notAssigned" : "c.forbidden" };
    if (e instanceof UploadError) return { error: "a.uploadError" };
    throw e;
  }
}
const collectedUsd = (o: { exchangeRate: number; collections: { amount: number; currency: string }[] }) => o.collections.reduce((a, c) => a + (c.currency === "SYP" ? c.amount / o.exchangeRate : c.amount), 0);

export async function repSetStatus(orderId: string, to: string, _: FormResult, fd: FormData) {
  return wrap(async () => {
    const { u, o } = await mine(orderId);
    const chk = canTransition(o, to as OrderStatus, "rep");
    if (!chk.ok) return { error: chk.reason === "payment_not_cleared" ? "r.notApproved" : "a.badTransition" };
    if (to === "delivered" && o.paymentMethod === "cod" && collectedUsd(o) + 0.01 < o.total) return { error: "r.collectFirst" };
    const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
    const r = await db.order.updateMany({ where: { id: o.id, status: o.status }, data: { status: to } });
    if (r.count !== 1) return { error: "c.error" };
    await db.orderEvent.create({ data: { orderId: o.id, type: "status", fromStatus: o.status, toStatus: to, note, userId: u.id } });
    await audit(u.id, "rep_status", "order", o.id, { from: o.status, to });
    await notify({ audience: "admins", type: "order_status", params: { number: o.number, status: to }, link: `/admin/orders/${o.id}` });
    revalidatePath(`/rep/orders/${o.id}`);
    return { ok: true };
  });
}

export async function repAddNote(orderId: string, _: FormResult, fd: FormData) {
  return wrap(async () => {
    const { u, o } = await mine(orderId);
    const note = String(fd.get("note") ?? "").trim().slice(0, 1000);
    if (!note) return { error: "c.required" };
    await db.orderEvent.create({ data: { orderId: o.id, type: "note", note, userId: u.id } });
    return { ok: true };
  });
}

export async function repUploadProof(orderId: string, _: FormResult, fd: FormData) {
  return wrap(async () => {
    const { u, o } = await mine(orderId);
    const files = fd.getAll("photos").map(fileOrNull).filter(Boolean) as File[];
    if (!files.length) return { error: "c.required" };
    for (const f of files.slice(0, 4)) {
      const s = await saveImage(f, { dir: "proofs", private: true, max: 1600, quality: 75 });
      await db.orderAttachment.create({ data: { orderId: o.id, path: s.path, kind: "delivery_proof", userId: u.id, note: String(fd.get("note") ?? "").slice(0, 300) || null } });
    }
    await db.orderEvent.create({ data: { orderId: o.id, type: "proof", userId: u.id } });
    return { ok: true };
  });
}

export async function repCollectCash(orderId: string, _: FormResult, fd: FormData) {
  return wrap(async () => {
    const { u, o } = await mine(orderId);
    if (!hasPerm(u, "rep_collect_cash")) return { error: "c.forbidden" };
    if (o.paymentMethod !== "cod") return { error: "c.forbidden" };
    const currency = fd.get("currency") === "SYP" ? "SYP" : "USD";
    const amount = Number(String(fd.get("amount") ?? "").replace(/,/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) return { error: "c.required" };
    const usd = currency === "SYP" ? amount / o.exchangeRate : amount;
    if (collectedUsd(o) + usd > o.total * 1.05 + 1) return { error: "a.badAmount" };
    await db.cashCollection.create({ data: { orderId: o.id, repId: u.id, amount, currency, note: String(fd.get("note") ?? "").slice(0, 300) || null } });
    const full = collectedUsd(o) + usd + 0.01 >= o.total;
    if (full) await db.order.update({ where: { id: o.id }, data: { paymentStatus: "cod_collected" } });
    await db.orderEvent.create({ data: { orderId: o.id, type: "cash", note: `${amount} ${currency}`, userId: u.id } });
    await audit(u.id, "cod_collect", "order", o.id, { amount, currency }, true);
    return { ok: true };
  });
}
