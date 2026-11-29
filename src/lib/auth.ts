import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { hasPerm, type Permission } from "./permissions";

export const SESSION_COOKIE = "sdz_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (min 32 chars)");
  return new TextEncoder().encode(s);
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: string, role: string) {
  const token = await new SignJWT({ uid: userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readToken(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as { uid: string; role: string; iat: number };
  } catch {
    return null;
  }
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;

export async function getUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const p = await readToken(token);
  if (!p) return null;
  const user = await db.user.findUnique({
    where: { id: p.uid },
    select: { id: true, name: true, username: true, phone: true, role: true, permissions: true, active: true, mustChangePassword: true, customer: { select: { id: true } } },
  });
  if (!user || !user.active) return null;
  return user;
}

/** For pages: redirect to login when not allowed. */
export async function requireRole(roles: string[], next = "/") {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!roles.includes(u.role)) redirect("/");
  return u;
}

export async function requireRepPage() {
  const u = await requireRole(["rep"], "/rep");
  if (u.mustChangePassword) redirect("/account/password?must=1");
  return u;
}

export async function requireStaffPage(perm?: Permission) {
  const u = await requireRole(["admin", "staff"], "/admin");
  if (u.mustChangePassword) redirect("/account/password?must=1");
  if (perm && !hasPerm(u, perm)) redirect("/admin?denied=1");
  return u;
}

export class AuthError extends Error {}

/** For server actions / route handlers: throws instead of redirecting. */
export async function assertStaff(perm?: Permission) {
  const u = await getUser();
  if (!u || (u.role !== "admin" && u.role !== "staff")) throw new AuthError("forbidden");
  if (perm && !hasPerm(u, perm)) throw new AuthError("forbidden");
  return u;
}

export async function assertAdmin() {
  const u = await getUser();
  if (!u || u.role !== "admin") throw new AuthError("forbidden");
  return u;
}

export async function assertRep() {
  const u = await getUser();
  if (!u || u.role !== "rep") throw new AuthError("forbidden");
  return u;
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}

const attempts = new Map<string, { n: number; until: number }>();
export function loginRateLimited(key: string): boolean {
  const now = Date.now();
  const a = attempts.get(key);
  if (a && a.until > now && a.n >= 10) return true;
  return false;
}
export function noteLoginFailure(key: string) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.until < now) attempts.set(key, { n: 1, until: now + 15 * 60_000 });
  else a.n++;
}
export function clearLoginFailures(key: string) {
  attempts.delete(key);
}

export function randomPassword(len = 8) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}
