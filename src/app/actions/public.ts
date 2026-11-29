"use server";
import { db } from "@/lib/db";
import { getUser, clientIp, loginRateLimited, noteLoginFailure } from "@/lib/auth";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { fileOrNull, saveImage, UploadError } from "@/lib/storage";
import { nextNumber, randomToken } from "@/lib/counters";
import { notify } from "@/lib/audit";

export type PublicResult = { ok: true; number?: string; token?: string } | { ok: false; error: string };

export async function serviceRequestAction(fd: FormData): Promise<PublicResult> {
  const name = String(fd.get("name") || "").trim().slice(0, 120);
  const phoneRaw = String(fd.get("phone") || "");
  const address = String(fd.get("address") || "").trim().slice(0, 500);
  const description = String(fd.get("description") || "").trim().slice(0, 3000);
  const typeId = String(fd.get("serviceTypeId") || "");
  if (!name || !address || !description || !typeId) return { ok: false, error: "c.required" };
  if (!isValidPhone(phoneRaw)) return { ok: false, error: "co.invalidPhone" };
  const type = await db.serviceType.findFirst({ where: { id: typeId, active: true } });
  if (!type) return { ok: false, error: "c.required" };
  const key = `svc|${await clientIp()}`;
  if (loginRateLimited(key)) return { ok: false, error: "auth.rateLimited" };
  noteLoginFailure(key); // simple throttle: at most a few requests per window per IP
  const photos: string[] = [];
  try {
    for (const f of fd.getAll("photos").slice(0, 6)) {
      const file = fileOrNull(f);
      if (file) photos.push((await saveImage(file, { dir: "services", private: true, max: 1600, quality: 78 })).path);
    }
  } catch (e) {
    return { ok: false, error: e instanceof UploadError ? "c.error" : "c.error" };
  }
  const phone = normalizePhone(phoneRaw);
  const user = await getUser();
  const customerId = user?.customer?.id ?? (await db.customer.findUnique({ where: { phone }, select: { id: true } }))?.id ?? (await db.customer.create({ data: { name, phone, address, governorate: String(fd.get("governorate") || "").trim() || null } })).id;
  const pref = String(fd.get("preferredDate") || "");
  const preferredDate = pref && !Number.isNaN(Date.parse(pref)) ? new Date(pref) : null;
  const req = await db.$transaction(async (tx) =>
    tx.serviceRequest.create({
      data: { number: await nextNumber(tx, "service", "SRV"), accessToken: randomToken(), customerId, serviceTypeId: type.id, name, phone, governorate: String(fd.get("governorate") || "").trim() || null, address, description, photos: JSON.stringify(photos), preferredDate },
    })
  );
  await notify({ audience: "admins", type: "service_new", params: { number: req.number }, link: `/admin/services/${req.id}` });
  return { ok: true, number: req.number, token: req.accessToken };
}

export async function inquiryAction(fd: FormData): Promise<PublicResult> {
  const name = String(fd.get("name") || "").trim().slice(0, 120);
  const phone = String(fd.get("phone") || "").trim().slice(0, 40);
  const message = String(fd.get("message") || "").trim().slice(0, 3000);
  if (!name || !phone || !message) return { ok: false, error: "c.required" };
  const key = `inq|${await clientIp()}`;
  if (loginRateLimited(key)) return { ok: false, error: "auth.rateLimited" };
  noteLoginFailure(key);
  await db.inquiry.create({ data: { name, phone, message } });
  await notify({ audience: "admins", type: "inquiry_new", params: { name }, link: "/admin/inquiries" });
  return { ok: true };
}
