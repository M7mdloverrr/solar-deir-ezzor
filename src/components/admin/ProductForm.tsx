"use client";
import { useActionState, startTransition } from "react";
import { useI18n } from "../I18nProvider";
import { saveProduct, deleteProductImage, makeMainImage, deleteProduct } from "@/app/actions/admin/products";
import { ActionButton } from "./ActionButton";
import { useRouter } from "next/navigation";

type P = {
  id: string; sku: string; model: string | null; nameAr: string; nameEn: string; nameDe: string; descAr: string; descEn: string; descDe: string;
  categoryId: string | null; brandId: string | null; purchasePrice: number; price: number; discountPrice: number | null; discountEndsAt: string;
  stock: number; lowStockThreshold: number; warrantyAr: string | null; warrantyEn: string | null; warrantyDe: string | null;
  availability: string; specsText: string; featured: boolean; active: boolean; datasheet: string | null; images: { id: string; path: string }[];
};

function F({ p, name, label, type = "text", dir, def, req }: { p: P | null; name: keyof P; label: string; type?: string; dir?: string; def?: string | number | null; req?: boolean }) {
  return (
    <label><span className="label">{label}{req && " *"}</span><input className="input" name={name} type={type} step={type === "number" ? "any" : undefined} dir={dir} required={req} defaultValue={def ?? (p ? String(p[name] ?? "") : "")} /></label>
  );
}

export function ProductForm({ p, cats, brands }: { p: P | null; cats: { id: string; name: string }[]; brands: { id: string; name: string }[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, action, pending] = useActionState(saveProduct, undefined);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }} className="space-y-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      {state?.error && <p className="rounded-xl bg-danger/10 p-2 font-bold text-danger">{t(state.error)}</p>}
      <section className="card grid gap-3 p-4 sm:grid-cols-3">
        <F p={p} name="nameAr" label={t("a.nameAr")} req /><F p={p} name="nameEn" label={t("a.nameEn")} dir="ltr" /><F p={p} name="nameDe" label={t("a.nameDe")} dir="ltr" />
        <F p={p} name="sku" label="SKU" dir="ltr" req /><F p={p} name="model" label={t("p.model")} dir="ltr" />
        <label><span className="label">{t("p.availability")}</span><select name="availability" className="input" defaultValue={p?.availability ?? "in_stock"}>{["in_stock", "preorder", "out_of_stock", "coming_soon"].map((a) => <option key={a} value={a}>{t(`p.av.${a}`)}</option>)}</select></label>
        <label><span className="label">{t("a.category")}</span><select name="categoryId" className="input" defaultValue={p?.categoryId ?? ""}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label><span className="label">{t("p.brand")}</span><select name="brandId" className="input" defaultValue={p?.brandId ?? ""}><option value="">—</option>{brands.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <div className="flex items-end gap-4 text-sm"><label className="flex items-center gap-1"><input type="checkbox" name="featured" defaultChecked={p?.featured} />{t("a.featured")}</label><label className="flex items-center gap-1"><input type="checkbox" name="active" defaultChecked={p ? p.active : true} />{t("a.visible")}</label></div>
      </section>
      <section className="card grid gap-3 p-4 sm:grid-cols-3">
        <F p={p} name="purchasePrice" label={`${t("a.purchasePrice")} (USD)`} type="number" /><F p={p} name="price" label={`${t("a.salePrice")} (USD)`} type="number" req />
        <F p={p} name="discountPrice" label={`${t("a.discountPrice")} (USD)`} type="number" /><F p={p} name="discountEndsAt" label={t("a.discountEnds")} type="date" />
        <F p={p} name="stock" label={t("a.stock")} type="number" def={p?.stock ?? 0} /><F p={p} name="lowStockThreshold" label={t("a.lowStockAt")} type="number" def={p?.lowStockThreshold ?? 3} />
        <F p={p} name="warrantyAr" label={`${t("p.warranty")} (AR)`} /><F p={p} name="warrantyEn" label={`${t("p.warranty")} (EN)`} dir="ltr" /><F p={p} name="warrantyDe" label={`${t("p.warranty")} (DE)`} dir="ltr" />
      </section>
      <section className="card grid gap-3 p-4 lg:grid-cols-3">
        {(["descAr", "descEn", "descDe"] as const).map((k) => <label key={k}><span className="label">{t(`a.${k}`)}</span><textarea name={k} rows={5} className="input" dir={k === "descAr" ? "rtl" : "ltr"} defaultValue={p?.[k] ?? ""} /></label>)}
        <label className="lg:col-span-3"><span className="label">{t("p.specs")}</span><textarea name="specs" rows={5} className="input font-mono text-sm" dir="ltr" placeholder={"power: 550 W\nvoltage: 41.9 V"} defaultValue={p?.specsText ?? ""} /><span className="text-xs text-muted">{t("a.specsHint")}</span></label>
      </section>
      <section className="card space-y-3 p-4">
        {!!p?.images.length && <div className="flex flex-wrap gap-3">{p.images.map((im, i) => (
          <div key={im.id} className="space-y-1 text-center text-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/${im.path.replace(/^public\//, "files/")}`} alt="" className={`h-24 w-24 rounded-lg border object-cover ${i === 0 ? "border-gold border-2" : "border-line"}`} />
            <div className="flex gap-1">{i > 0 && <ActionButton className="btn-ghost !px-1 !py-0.5 text-[10px]" action={() => makeMainImage(im.id)} label={t("a.makeMain")} />}<ActionButton className="btn-ghost !px-1 !py-0.5 text-[10px] text-danger" action={() => deleteProductImage(im.id)} label={t("c.delete")} confirm={t("c.confirmDelete")} /></div>
          </div>))}</div>}
        <label className="block"><span className="label">{p?.images.length ? t("a.extraImages") : t("a.mainImage")}</span><input type="file" name="images" accept="image/*" multiple className="input" /></label>
        <label className="block"><span className="label">{t("a.datasheet")} (PDF){p?.datasheet && <a className="ms-2 text-accent" target="_blank" rel="noopener" href={`/${p.datasheet.replace(/^public\//, "files/")}`}>📄</a>}</span><input type="file" name="datasheet" accept="application/pdf" className="input" /></label>
      </section>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "…" : t("c.save")}</button>
        {p && <ActionButton className="btn-ghost text-danger" label={t("c.delete")} confirm={t("c.confirmDelete")} action={async () => { await deleteProduct(p.id); router.push("/admin/products"); return { ok: true }; }} />}
      </div>
    </form>
  );
}
