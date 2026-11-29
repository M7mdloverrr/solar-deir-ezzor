import fs from "node:fs/promises";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { contentType, resolveStored } from "@/lib/storage";

/** Private files (receipts, delivery proofs, service photos) – access checked per request. */
export async function GET(_req: Request, ctx: RouteContext<"/api/secure/[...path]">) {
  const { path } = await ctx.params;
  const rel = path.join("/");
  if (!rel.startsWith("private/")) return new Response("Not found", { status: 404 });
  const user = await getUser();
  if (!user) return new Response("Forbidden", { status: 403 });
  let ok = false;
  const staff = user.role === "admin" || user.role === "staff";
  const receipt = await db.paymentReceipt.findFirst({ where: { path: rel }, select: { order: { select: { assignedRepId: true, customerId: true } } } });
  if (receipt) {
    ok = (staff && (hasPerm(user, "payments_review") || hasPerm(user, "orders"))) ||
      (user.role === "rep" && receipt.order.assignedRepId === user.id && hasPerm(user, "rep_view_receipts")) ||
      (user.role === "customer" && receipt.order.customerId === user.customer?.id);
  } else {
    const att = await db.orderAttachment.findFirst({ where: { path: rel }, select: { order: { select: { assignedRepId: true } } } });
    if (att) ok = (staff && hasPerm(user, "orders")) || (user.role === "rep" && att.order.assignedRepId === user.id);
    else {
      const svc = await db.serviceRequest.findFirst({ where: { photos: { contains: rel } }, select: { technicianId: true } });
      if (svc) ok = (staff && hasPerm(user, "services")) || (user.role === "rep" && svc.technicianId === user.id);
      else if (rel.startsWith("private/qr/")) ok = staff;
    }
  }
  if (!ok) return new Response("Forbidden", { status: 403 });
  try {
    const buf = await fs.readFile(resolveStored(rel));
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": contentType(rel), "Cache-Control": "private, no-store" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
