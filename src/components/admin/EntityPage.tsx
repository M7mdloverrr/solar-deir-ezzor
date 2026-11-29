import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { ENTITIES, type EntityKind } from "@/lib/entities";
import { EntityManager } from "./EntityManager";

export async function EntityPage({ kind, intro }: { kind: EntityKind; intro?: string }) {
  const def = ENTITIES[kind];
  await requireStaffPage(def.perm);
  const t = await getT();
  const m = (db as unknown as Record<string, { findMany(a: unknown): Promise<Record<string, unknown>[]> }>)[def.model];
  const rows: (Record<string, unknown> & { id: string })[] = (await m.findMany({ orderBy: [{ sortOrder: "asc" }] })).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]))) as (Record<string, unknown> & { id: string })[];
  if (kind === "category") {
    const kids = (pid: unknown) => rows.filter((r) => (r.parentId ?? null) === pid);
    const tree: typeof rows = [];
    for (const r of kids(null)) { tree.push(r); for (const c of kids(r.id)) tree.push({ ...c, nameAr: `— ${c.nameAr}` }); }
    rows.splice(0, rows.length, ...tree, ...rows.filter((r) => !tree.some((x) => x.id === r.id)));
  }
  const options: Record<string, { value: string; label: string }[]> = { currencies: [{ value: "USD", label: "USD" }, { value: "SYP", label: "SYP" }] };
  if (def.fields.some((f) => f.options === "categories")) options.categories = (await db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" } })).map((c) => ({ value: c.id, label: c.nameAr }));
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t(def.title)}</h1>
      {intro && <p className="text-sm text-muted">{t(intro)}</p>}
      <EntityManager kind={kind} fields={def.fields} rows={rows} options={options} />
    </div>
  );
}
