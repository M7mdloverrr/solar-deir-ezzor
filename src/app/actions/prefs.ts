"use server";
import { cookies } from "next/headers";
import { LOCALES, type Locale } from "@/i18n/dict";
import { THEMES, type Theme } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

const YEAR = 60 * 60 * 24 * 365;

export async function setLocale(l: string) {
  if (!LOCALES.includes(l as Locale)) return;
  (await cookies()).set("lang", l, { maxAge: YEAR, path: "/", sameSite: "lax" });
  const u = await getUser();
  if (u) await db.user.update({ where: { id: u.id }, data: { locale: l } });
}

export async function setTheme(t: string) {
  if (!THEMES.includes(t as Theme)) return;
  (await cookies()).set("theme", t, { maxAge: YEAR, path: "/", sameSite: "lax" });
  const u = await getUser();
  if (u) await db.user.update({ where: { id: u.id }, data: { theme: t } });
}

export async function setCurrency(c: string) {
  if (c !== "USD" && c !== "SYP") return;
  (await cookies()).set("cur", c, { maxAge: YEAR, path: "/", sameSite: "lax" });
}
