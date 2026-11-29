"use client";
import { useActionState, useState, startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "../I18nProvider";
import type { EntityKind, Field } from "@/lib/entities";
import { deleteEntity, moveEntity, saveEntity } from "@/app/actions/admin/entities";
import { ActionButton } from "./ActionButton";

type Row = Record<string, unknown> & { id: string };
type Opt = { value: string; label: string };

function label(t: (k: string) => string, l: string) {
  const [k, lang] = l.split("|");
  return lang ? `${t(k)} (${lang})` : t(k);
}
const img = (p: unknown) => (typeof p === "string" && p ? (p.startsWith("public/") ? "/files/" + p.slice(7) : p) : "");

function EntityForm({ kind, fields, row, options, onDone }: { kind: EntityKind; fields: Field[]; row?: Row; options: Record<string, Opt[]>; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, action, pending] = useActionState(saveEntity.bind(null, kind), {});
  useEffect(() => { if (state.ok) { router.refresh(); onDone(); } }, [state, router, onDone]);
  return (
    <form className="grid gap-3 rounded-xl border border-line bg-soft/40 p-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      {row && <input type="hidden" name="id" value={row.id} />}
      {fields.map((f) => {
        const v = row?.[f.name];
        const L = <span className="label">{label(t, f.label)}{f.required && " *"}</span>;
        if (f.type === "bool") return <label key={f.name} className="flex items-center gap-2 text-sm"><input type="checkbox" name={f.name} defaultChecked={row ? Boolean(v) : true} />{label(t, f.label)}</label>;
        if (f.type === "textarea") return <label key={f.name} className="sm:col-span-3">{L}<textarea name={f.name} rows={3} className="input" dir={f.name.endsWith("Ar") ? "rtl" : "ltr"} defaultValue={String(v ?? "")} required={f.required} /></label>;
        if (f.type === "select") return <label key={f.name}>{L}<select name={f.name} className="input" defaultValue={String(v ?? "")}>{f.options !== "currencies" && <option value="">—</option>}{(options[f.options!] ?? []).filter((o) => o.value !== row?.id).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
        if (f.type === "image") return (
          <label key={f.name}>{L}
            {img(v) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={img(v)} alt="" className="mb-1 h-16 rounded border border-line object-contain" />}
            <input type="file" name={f.name} accept="image/*" className="input" />
            {!!v && !f.required && <span className="flex items-center gap-1 text-xs"><input type="checkbox" name={`${f.name}__clear`} />{t("c.delete")}</span>}
          </label>
        );
        return <label key={f.name}>{L}<input name={f.name} type={f.type === "number" ? "number" : "text"} step="any" dir={f.type === "ltr" ? "ltr" : undefined} className="input" defaultValue={v == null ? "" : String(v)} required={f.required} /></label>;
      })}
      <div className="flex items-center gap-2 sm:col-span-3">
        <button className="btn-primary" disabled={pending}>{pending ? "…" : t("c.save")}</button>
        <button type="button" className="btn-ghost" onClick={onDone}>{t("c.cancel")}</button>
        {state.error && <span className="text-sm font-bold text-danger">{t(state.error)}</span>}
      </div>
    </form>
  );
}

export function EntityManager({ kind, fields, rows, options }: { kind: EntityKind; fields: Field[]; rows: Row[]; options: Record<string, Opt[]> }) {
  const { t } = useI18n();
  const [edit, setEdit] = useState<string | null>(null);
  const cols = fields.filter((f) => f.list);
  const show = (f: Field, r: Row) => {
    const v = r[f.name];
    if (f.type === "image") return img(v) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img(v)} alt="" className="h-10 max-w-24 rounded object-contain" /> : "—";
    if (f.type === "select") return (options[f.options!] ?? []).find((o) => o.value === v)?.label ?? "—";
    return v == null || v === "" ? "—" : String(v);
  };
  return (
    <div className="space-y-3">
      {edit === "new" ? <EntityForm kind={kind} fields={fields} options={options} onDone={() => setEdit(null)} /> : <button className="btn-primary" onClick={() => setEdit("new")}>+ {t("c.add")}</button>}
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr>{cols.map((c) => <th key={c.name}>{label(t, c.label)}</th>)}<th>{t("a.visible")}</th><th /></tr></thead>
        <tbody>{rows.map((r, i) => edit === r.id ? (
          <tr key={r.id}><td colSpan={cols.length + 2}><EntityForm kind={kind} fields={fields} row={r} options={options} onDone={() => setEdit(null)} /></td></tr>
        ) : (
          <tr key={r.id} className={r.active === false ? "opacity-50" : ""}>
            {cols.map((c) => <td key={c.name}>{show(c, r)}</td>)}
            <td>{r.active === false ? "✗" : "✓"}</td>
            <td className="whitespace-nowrap">
              <div className="flex gap-1">
                <ActionButton className="btn-ghost !px-2 !py-1" label="↑" action={moveEntity.bind(null, kind, r.id, -1)} />
                <ActionButton className="btn-ghost !px-2 !py-1" label="↓" action={moveEntity.bind(null, kind, r.id, 1)} />
                <button className="btn-ghost !px-2 !py-1" onClick={() => setEdit(r.id)}>{t("c.edit")}</button>
                <ActionButton className="btn-ghost !px-2 !py-1 text-danger" label={t("c.delete")} confirm={t("c.confirmDelete")} action={deleteEntity.bind(null, kind, r.id)} />
              </div>
              {i === -1 && null}
            </td>
          </tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
