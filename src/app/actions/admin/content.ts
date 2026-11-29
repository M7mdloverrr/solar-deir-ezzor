"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { DEFAULT_SETTINGS, type SettingKey } from "@/lib/settings";
import type { FormResult } from "@/components/admin/ActionForm";

const BOOL_KEYS = ["codEnabled", "shamCashEnabled", "homeDeliveryEnabled", "pickupEnabled", "shippingEnabled", "lowStockAlerts"];

function guard<A extends unknown[]>(fn: (...a: A) => Promise<FormResult>) {
  return async (...a: A): Promise<FormResult> => {
    try { return await fn(...a); } catch (e) { if (e instanceof AuthError) return { error: "c.forbidden" }; throw e; }
  };
}

export async function saveSettings(_: FormResult, fd: FormData): Promise<FormResult> {
  return guard(async () => {
    const u = await assertStaff("settings");
    const changed: Record<string, string> = {};
    for (const key of Object.keys(DEFAULT_SETTINGS) as SettingKey[]) {
      let v: string;
      if (BOOL_KEYS.includes(key)) v = fd.get(key) === "on" ? "true" : "false";
      else if (!fd.has(key)) continue;
      else v = String(fd.get(key) ?? "").trim().slice(0, 2000);
      if (key === "whatsapp") { v = v.replace(/\D/g, ""); if (v.length < 8) return { error: "a.badWhatsapp" }; }
      if (key === "defaultTheme" && !["light", "dark", "solar"].includes(v)) continue;
      if (key === "defaultLocale" && !["ar", "en", "de"].includes(v)) continue;
      await db.setting.upsert({ where: { key }, create: { key, value: v }, update: { value: v } });
      changed[key] = v;
    }
    await audit(u.id, "settings_update", "setting", null, Object.keys(changed));
    revalidatePath("/", "layout");
    return { ok: true };
  })();
}

export async function saveHomeSections(_: FormResult, fd: FormData): Promise<FormResult> {
  return guard(async () => {
    const u = await assertStaff("content");
    const rows = await db.homeSection.findMany();
    for (const r of rows) {
      const order = Number(fd.get(`order_${r.key}`));
      await db.homeSection.update({ where: { id: r.id }, data: { enabled: fd.get(`on_${r.key}`) === "on", sortOrder: Number.isFinite(order) ? order : r.sortOrder } });
    }
    await audit(u.id, "home_sections", "homeSection");
    revalidatePath("/");
    return { ok: true };
  })();
}

export async function savePage(slug: string, _: FormResult, fd: FormData): Promise<FormResult> {
  return guard(async () => {
    const u = await assertStaff("content");
    const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 50000);
    if (!s("titleAr")) return { error: "c.required" };
    const data = { titleAr: s("titleAr"), titleEn: s("titleEn") || s("titleAr"), titleDe: s("titleDe") || s("titleEn") || s("titleAr"), bodyAr: s("bodyAr"), bodyEn: s("bodyEn"), bodyDe: s("bodyDe"), published: fd.get("published") === "on" };
    await db.page.update({ where: { slug }, data });
    await audit(u.id, "page_update", "page", slug, { published: data.published });
    revalidatePath("/", "layout");
    return { ok: true };
  })();
}
