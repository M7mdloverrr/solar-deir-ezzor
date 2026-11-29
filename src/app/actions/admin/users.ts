"use server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { assertStaff, AuthError, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { REP_PERMISSIONS, STAFF_PERMISSIONS } from "@/lib/permissions";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import type { FormResult } from "@/components/admin/ActionForm";

const tempPassword = () => Array.from(crypto.randomBytes(8), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const s = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
async function wrap(fn: () => Promise<FormResult>): Promise<FormResult> {
  try { return await fn(); } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    if ((e as { code?: string }).code === "P2002") return { error: "a.f.duplicate" };
    throw e;
  }
}
function permsFrom(fd: FormData, role: string) {
  const allowed: readonly string[] = role === "rep" ? REP_PERMISSIONS : STAFF_PERMISSIONS;
  return JSON.stringify(fd.getAll("perm").map(String).filter((p) => allowed.includes(p)));
}

export async function createStaff(_: FormResult, fd: FormData) {
  return wrap(async () => {
    const u = await assertStaff("staff");
    const role = s(fd, "role");
    if (!["staff", "rep", ...(u.role === "admin" ? ["admin"] : [])].includes(role)) return { error: "c.forbidden" };
    const name = s(fd, "name", 120);
    const username = s(fd, "username", 40).toLowerCase() || null;
    const phone = s(fd, "phone") ? normalizePhone(s(fd, "phone")) : null;
    if (!name || (!username && !phone)) return { error: "c.required" };
    if (phone && !isValidPhone(phone)) return { error: "co.invalidPhone" };
    const password = tempPassword();
    const nu = await db.user.create({ data: { name, username, phone, role, permissions: role === "admin" ? "[]" : permsFrom(fd, role), passwordHash: await hashPassword(password), mustChangePassword: true } });
    await audit(u.id, "staff_create", "user", nu.id, { role, username, phone });
    return { ok: true, creds: { username: username || phone!, password, phone: phone ?? undefined } };
  });
}

export async function updateStaff(userId: string, _: FormResult, fd: FormData) {
  return wrap(async () => {
    const u = await assertStaff("staff");
    const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (target.role === "customer" || (target.role === "admin" && u.role !== "admin")) return { error: "c.forbidden" };
    if (target.id === u.id && fd.get("active") !== "on") return { error: "c.forbidden" };
    await db.user.update({ where: { id: userId }, data: { name: s(fd, "name", 120) || target.name, active: fd.get("active") === "on", permissions: target.role === "admin" ? "[]" : permsFrom(fd, target.role) } });
    await audit(u.id, "staff_update", "user", userId, { active: fd.get("active") === "on", perms: fd.getAll("perm") });
    return { ok: true };
  });
}

export async function resetPassword(userId: string, _: FormResult) {
  return wrap(async () => {
    const u = await assertStaff("customers");
    const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (target.role !== "customer" && !(await assertStaff("staff").then(() => true).catch(() => false))) return { error: "c.forbidden" };
    if (target.role === "admin" && u.role !== "admin") return { error: "c.forbidden" };
    const password = tempPassword();
    await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password), mustChangePassword: true } });
    await audit(u.id, "password_reset", "user", userId);
    return { ok: true, creds: { username: target.username || target.phone || "", password, phone: target.phone ?? undefined } };
  });
}

export async function saveCustomer(customerId: string | null, _: FormResult, fd: FormData) {
  return wrap(async () => {
    const u = await assertStaff("customers");
    const name = s(fd, "name", 120);
    const phone = normalizePhone(s(fd, "phone"));
    if (!name || !isValidPhone(phone)) return { error: !name ? "c.required" : "co.invalidPhone" };
    const data = { name, phone, governorate: s(fd, "governorate") || null, city: s(fd, "city") || null, district: s(fd, "district") || null, address: s(fd, "address", 500) || null, notes: s(fd, "notes", 1000) || null };
    const c = customerId ? await db.customer.update({ where: { id: customerId }, data }) : await db.customer.create({ data });
    await audit(u.id, customerId ? "customer_update" : "customer_create", "customer", c.id);
    if (!customerId && fd.get("login") === "on") return activate(c.id, u.id);
    return { ok: true };
  });
}

async function activate(customerId: string, byId: string): Promise<FormResult> {
  const c = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
  if (c.userId) return { error: "a.f.duplicate" };
  if (await db.user.findUnique({ where: { phone: c.phone } })) return { error: "a.f.duplicate" };
  const password = tempPassword();
  const user = await db.user.create({ data: { name: c.name, phone: c.phone, role: "customer", passwordHash: await hashPassword(password), mustChangePassword: true } });
  await db.customer.update({ where: { id: c.id }, data: { userId: user.id } });
  await audit(byId, "customer_login_activate", "customer", c.id);
  return { ok: true, creds: { username: c.phone, password, phone: c.phone } };
}

export async function activateLogin(customerId: string, _: FormResult) {
  return wrap(async () => activate(customerId, (await assertStaff("customers")).id));
}

export async function setUserActive(userId: string, active: boolean, _: FormResult) {
  return wrap(async () => {
    const u = await assertStaff("customers");
    const t = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (t.role !== "customer") return { error: "c.forbidden" };
    await db.user.update({ where: { id: userId }, data: { active } });
    await audit(u.id, active ? "user_enable" : "user_disable", "user", userId);
    return { ok: true };
  });
}
