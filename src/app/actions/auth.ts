"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { clearLoginFailures, clientIp, createSession, destroySession, getUser, hashPassword, loginRateLimited, noteLoginFailure, verifyPassword } from "@/lib/auth";
import { isValidPhone, normalizePhone, toLatinDigits } from "@/lib/phone";
import { getPrefs } from "@/i18n/server";
import { audit } from "@/lib/audit";

export type FormState = { error?: string; ok?: boolean } | undefined;

function safeNext(n: FormDataEntryValue | null) {
  const s = String(n || "");
  return s.startsWith("/") && !s.startsWith("//") ? s : "";
}

function homeFor(role: string) {
  return role === "admin" || role === "staff" ? "/admin" : role === "rep" ? "/rep" : "/account";
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const ident = toLatinDigits(String(fd.get("identifier") || "")).trim();
  const pw = String(fd.get("password") || "");
  if (!ident || !pw) return { error: "auth.invalid" };
  const key = `${await clientIp()}|${ident.toLowerCase()}`;
  if (loginRateLimited(key)) return { error: "auth.rateLimited" };
  const phone = isValidPhone(ident) ? normalizePhone(ident) : null;
  const user = await db.user.findFirst({ where: { OR: [{ username: ident.toLowerCase() }, ...(phone ? [{ phone }] : [])] } });
  if (!user || !(await verifyPassword(pw, user.passwordHash))) {
    noteLoginFailure(key);
    return { error: "auth.invalid" };
  }
  if (!user.active) return { error: "auth.disabled" };
  clearLoginFailures(key);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id, user.role);
  if (user.role !== "customer") await audit(user.id, "login", "user", user.id);
  if (user.mustChangePassword) redirect("/account/password?must=1");
  const next = safeNext(fd.get("next"));
  redirect(next && (user.role !== "customer" || !next.startsWith("/admin")) ? next : homeFor(user.role));
}

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const name = String(fd.get("name") || "").trim().slice(0, 120);
  const username = toLatinDigits(String(fd.get("username") || "")).trim().toLowerCase().slice(0, 40) || null;
  const rawPhone = String(fd.get("phone") || "").trim();
  const pw = String(fd.get("password") || "");
  if (!name) return { error: "c.required" };
  if (!username && !rawPhone) return { error: "auth.needIdentifier" };
  if (username && !/^[a-z0-9_.-]{3,40}$/.test(username)) return { error: "auth.username" };
  if (rawPhone && !isValidPhone(rawPhone)) return { error: "co.invalidPhone" };
  if (pw.length < 4) return { error: "auth.shortPassword" };
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  const taken = await db.user.findFirst({ where: { OR: [...(username ? [{ username }] : []), ...(phone ? [{ phone }] : [])] } });
  if (taken) return { error: "auth.taken" };
  const { locale } = await getPrefs();
  const user = await db.user.create({ data: { name, username, phone, passwordHash: await hashPassword(pw), role: "customer", locale } });
  // Create a customer record only when none exists for this phone. Existing (guest) records are linked by an admin after verification.
  if (phone && !(await db.customer.findUnique({ where: { phone } }))) await db.customer.create({ data: { name, phone, userId: user.id } });
  await createSession(user.id, user.role);
  redirect(safeNext(fd.get("next")) || "/account");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) redirect("/login");
  const cur = String(fd.get("current") || "");
  const pw = String(fd.get("password") || "");
  if (pw.length < (u.role === "customer" ? 4 : 8)) return { error: "auth.shortPassword" };
  const full = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  if (!(await verifyPassword(cur, full.passwordHash))) return { error: "auth.invalid" };
  await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw), mustChangePassword: false } });
  await audit(u.id, "password_change", "user", u.id);
  redirect(homeFor(u.role));
}

export async function trackAction(_: FormState, fd: FormData): Promise<FormState> {
  const number = toLatinDigits(String(fd.get("number") || "")).trim().toUpperCase();
  const code = toLatinDigits(String(fd.get("code") || "")).trim().toLowerCase();
  const key = `track|${await clientIp()}`;
  if (loginRateLimited(key)) return { error: "auth.rateLimited" };
  const o = number && code.length >= 8 ? await db.order.findUnique({ where: { number }, select: { number: true, accessToken: true } }) : null;
  if (!o || !o.accessToken.startsWith(code)) {
    noteLoginFailure(key);
    return { error: "o.notFound" };
  }
  redirect(`/order/${o.number}?t=${o.accessToken}`);
}
