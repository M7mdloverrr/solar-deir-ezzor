"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { loadOrderForViewer } from "@/lib/orders";
import { fileOrNull, saveImage, removeStored, UploadError } from "@/lib/storage";
import { notify } from "@/lib/audit";
import { toLatinDigits } from "@/lib/phone";

export async function uploadReceiptAction(fd: FormData): Promise<{ ok: boolean; error?: string }> {
  const number = String(fd.get("number") || "");
  const token = String(fd.get("token") || "") || undefined;
  const user = await getUser();
  const order = await loadOrderForViewer(number, token, user?.customer?.id);
  if (!order) return { ok: false, error: "o.notFound" };
  if (order.paymentMethod !== "sham_cash" || !["awaiting_payment", "reupload_requested", "rejected"].includes(order.paymentStatus) || ["cancelled", "returned"].includes(order.status))
    return { ok: false, error: "c.forbidden" };
  const file = fileOrNull(fd.get("receipt"));
  if (!file) return { ok: false, error: "c.required" };
  const transferNumber = toLatinDigits(String(fd.get("transferNumber") || "")).trim().slice(0, 64) || null;
  let saved: { path: string; sha256: string };
  try {
    saved = await saveImage(file, { dir: "receipts", private: true, max: 1800, quality: 82 });
  } catch (e) {
    return { ok: false, error: e instanceof UploadError ? "c.error" : "c.error" };
  }
  try {
    await db.$transaction(async (tx) => {
      if (transferNumber) {
        const dup = await tx.paymentReceipt.findFirst({ where: { transferNumber, status: { not: "rejected" }, OR: [{ accountId: order.paymentAccountId }, { accountId: null }] } });
        if (dup) throw new UploadError("dup");
      }
      await tx.paymentReceipt.create({ data: { orderId: order.id, accountId: order.paymentAccountId, path: saved.path, sha256: saved.sha256, transferNumber } });
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "awaiting_review", status: "awaiting_review" } });
      await tx.orderEvent.create({ data: { orderId: order.id, type: "receipt", fromStatus: order.status, toStatus: "awaiting_review", note: transferNumber ? `#${transferNumber}` : null, userId: user?.id } });
    });
  } catch (e) {
    await removeStored(saved.path);
    if (e instanceof UploadError || (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) return { ok: false, error: "o.receiptDuplicate" };
    throw e;
  }
  await notify({ audience: "admins", type: "receipt_uploaded", params: { number: order.number }, link: `/admin/payments` });
  revalidatePath(`/order/${order.number}`);
  return { ok: true };
}
