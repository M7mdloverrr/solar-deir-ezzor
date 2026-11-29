"use server";
import { db } from "@/lib/db";
import { assertRep, assertStaff, AuthError } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { audit, notify } from "@/lib/audit";
import type { FormResult } from "@/components/admin/ActionForm";

const STATUSES = ["new", "reviewing", "scheduled", "in_progress", "completed", "cancelled"];

export async function updateService(id: string, _: FormResult, fd: FormData): Promise<FormResult> {
  try {
    const u = await assertStaff("services");
    const prev = await db.serviceRequest.findUniqueOrThrow({ where: { id } });
    const status = String(fd.get("status") ?? "");
    const technicianId = String(fd.get("technicianId") ?? "") || null;
    if (!STATUSES.includes(status)) return { error: "c.error" };
    if (technicianId && !(await db.user.findFirst({ where: { id: technicianId, role: { in: ["rep", "staff", "admin"] }, active: true } }))) return { error: "c.error" };
    const ap = String(fd.get("appointmentAt") ?? "");
    const cost = String(fd.get("cost") ?? "").trim();
    await db.serviceRequest.update({ where: { id }, data: { status, technicianId, appointmentAt: ap ? new Date(ap) : null, cost: cost ? Number(cost) : null, adminNotes: String(fd.get("adminNotes") ?? "").slice(0, 2000) || null } });
    await audit(u.id, "service_update", "service", id, { status, technicianId, cost });
    if (technicianId && technicianId !== prev.technicianId) await notify({ userId: technicianId, type: "service_assigned", params: { number: prev.number }, link: "/rep/jobs" });
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}

/** Technician (rep with rep_services) may only move own jobs forward. */
export async function techSetStatus(id: string, status: "in_progress" | "completed", _: FormResult): Promise<FormResult> {
  try {
    const u = await assertRep();
    if (!hasPerm(u, "rep_services")) return { error: "c.forbidden" };
    const r = await db.serviceRequest.updateMany({ where: { id, technicianId: u.id, status: { in: status === "in_progress" ? ["scheduled", "reviewing", "new"] : ["in_progress", "scheduled"] } }, data: { status } });
    if (!r.count) return { error: "a.badTransition" };
    await audit(u.id, "service_status", "service", id, { status });
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}

export async function markInquiry(id: string, _: FormResult): Promise<FormResult> {
  try {
    await assertStaff("content");
    await db.inquiry.update({ where: { id }, data: { status: "handled" } });
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}

export async function markAllRead(_: FormResult): Promise<FormResult> {
  const u = await assertStaff();
  await db.notification.updateMany({ where: { read: false, OR: [{ audience: "admins" }, { userId: u.id }] }, data: { read: true } });
  return { ok: true };
}
