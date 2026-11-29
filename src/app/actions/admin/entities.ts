"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { ENTITIES, type EntityKind } from "@/lib/entities";
import { fileOrNull, removeStored, saveImage, UploadError } from "@/lib/storage";

type Delegate = {
  findUnique(a: unknown): Promise<Record<string, unknown> | null>;
  findMany(a: unknown): Promise<Record<string, unknown>[]>;
  create(a: unknown): Promise<{ id: string }>;
  update(a: unknown): Promise<unknown>;
  delete(a: unknown): Promise<unknown>;
  aggregate(a: unknown): Promise<{ _max: { sortOrder: number | null } }>;
};
const model = (k: EntityKind) => (db as unknown as Record<string, Delegate>)[ENTITIES[k].model];
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").slice(0, 60);

export async function saveEntity(kind: EntityKind, _: unknown, fd: FormData): Promise<{ ok?: boolean; error?: string }> {
  const def = ENTITIES[kind];
  if (!def) return { error: "c.error" };
  let u;
  try { u = await assertStaff(def.perm); } catch (e) { if (e instanceof AuthError) return { error: "c.forbidden" }; throw e; }
  const id = String(fd.get("id") || "");
  const m = model(kind);
  const prev = id ? await m.findUnique({ where: { id } }) : null;
  if (id && !prev) return { error: "c.error" };
  const data: Record<string, unknown> = {};
  try {
    for (const f of def.fields) {
      const raw = fd.get(f.name);
      if (f.type === "bool") data[f.name] = raw === "on";
      else if (f.type === "number") { const s = String(raw ?? "").trim(); data[f.name] = s === "" ? null : Number(s); if (s !== "" && !Number.isFinite(Number(s))) return { error: "c.required" }; }
      else if (f.type === "image") {
        const file = fileOrNull(raw);
        if (file) { data[f.name] = (await saveImage(file, { dir: def.imageDir || "misc", max: kind === "banner" ? 1600 : 800, quality: 78 })).path; if (prev?.[f.name]) await removeStored(String(prev[f.name])); }
        else if (fd.get(`${f.name}__clear`) === "on" && !f.required) { data[f.name] = null; if (prev?.[f.name]) await removeStored(String(prev[f.name])); }
        else if (f.required && !prev?.[f.name]) return { error: "c.required" };
      } else {
        const s = String(raw ?? "").trim().slice(0, f.type === "textarea" ? 5000 : 300);
        if (f.required && !s) return { error: "c.required" };
        data[f.name] = s || (f.name.endsWith("En") || f.name.endsWith("De") ? String(data[f.name.slice(0, -2) + "Ar"] ?? "") : f.type === "select" || f.name === "link" || f.name === "icon" || f.name.startsWith("eta") ? null : "");
      }
    }
  } catch (e) {
    if (e instanceof UploadError) return { error: "a.uploadError" };
    throw e;
  }
  if ("slug" in data && !data.slug) data.slug = slug(String(data.nameEn || data.name || "")) || `x-${Date.now()}`;
  if ("key" in data && !data.key) data.key = slug(String(data.nameEn || "")).replace(/-/g, "_") || `svc_${Date.now()}`;
  if (kind === "category" && id && data.parentId === id) data.parentId = null;
  if (kind === "account") data.currency = data.currency === "SYP" ? "SYP" : "USD";
  try {
    if (id) await m.update({ where: { id }, data });
    else {
      const max = await m.aggregate({ where: kind === "category" ? { parentId: data.parentId ?? null } : undefined, _max: { sortOrder: true } } as unknown);
      await m.create({ data: { ...data, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "a.f.duplicate" };
    throw e;
  }
  await audit(u.id, `${kind}_${id ? "update" : "create"}`, kind, id || null, kind === "account" ? { holderName: data.holderName, accountNumber: data.accountNumber, active: data.active } : undefined, kind === "account");
  revalidatePath(def.path);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteEntity(kind: EntityKind, id: string) {
  const def = ENTITIES[kind];
  const u = await assertStaff(def.perm);
  const m = model(kind);
  try {
    const row = await m.findUnique({ where: { id } });
    await m.delete({ where: { id } });
    for (const f of def.fields) if (f.type === "image" && row?.[f.name]) await removeStored(String(row[f.name]));
  } catch {
    // Still referenced (e.g. receipts point to an account, requests to a service type): hide it instead.
    await m.update({ where: { id }, data: { active: false } });
  }
  await audit(u.id, `${kind}_delete`, kind, id, undefined, kind === "account");
  revalidatePath(def.path);
  return { ok: true };
}

export async function moveEntity(kind: EntityKind, id: string, dir: -1 | 1) {
  const def = ENTITIES[kind];
  await assertStaff(def.perm);
  const m = model(kind);
  // Categories are ordered among their siblings only.
  const self = kind === "category" ? await db.category.findUnique({ where: { id }, select: { parentId: true } }) : null;
  const rows = (await m.findMany({ where: kind === "category" ? { parentId: self?.parentId ?? null } : undefined, orderBy: [{ sortOrder: "asc" }], select: { id: true, sortOrder: true } })) as { id: string; sortOrder: number }[];
  const i = rows.findIndex((r) => r.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= rows.length) return { ok: true };
  [rows[i], rows[j]] = [rows[j], rows[i]];
  await db.$transaction(rows.map((r, k) => (db as unknown as Record<string, { update(a: unknown): never }>)[def.model].update({ where: { id: r.id }, data: { sortOrder: k } })));
  revalidatePath(def.path);
  return { ok: true };
}
