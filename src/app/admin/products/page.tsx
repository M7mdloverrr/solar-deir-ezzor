import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { money } from "@/lib/fmt";
import { getRate } from "@/lib/settings";
import { publicUrl } from "@/lib/storage";

export default async function Products(props: PageProps<"/admin/products">) {
  await requireStaffPage("products");
  const sp = await props.searchParams;
  const [t, { locale, currency }, rate] = await Promise.all([getT(), getPrefs(), getRate()]);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const where: Prisma.ProductWhereInput = {
    ...(q ? { OR: [{ nameAr: { contains: q } }, { nameEn: { contains: q } }, { sku: { contains: q.toUpperCase() } }, { model: { contains: q } }] } : {}),
    ...(sp.low ? { availability: "in_stock", stock: { lte: db.product.fields.lowStockThreshold } } : {}),
  };
  const rows = await db.product.findMany({ where, orderBy: { updatedAt: "desc" }, take: 200, include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, category: { select: { nameAr: true } }, brand: { select: { name: true } } } });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h-title">{t("a.products")} ({rows.length})</h1>
        <div className="flex gap-2"><a href="/api/admin/export/products" className="btn-ghost">{t("a.export.products")}</a><Link href="/admin/products/new" className="btn-primary">+ {t("a.newProduct")}</Link></div>
      </div>
      <form className="card flex flex-wrap gap-2 p-3"><input name="q" defaultValue={q} placeholder={t("c.search")} className="input max-w-xs" /><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="low" value="1" defaultChecked={!!sp.low} />{t("a.lowStock")}</label><button className="btn-primary">{t("c.filter")}</button></form>
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr><th /><th>{t("c.name")}</th><th>SKU</th><th>{t("a.salePrice")}</th><th>{t("a.stock")}</th><th>{t("c.status")}</th></tr></thead>
        <tbody>{rows.map((p) => (
          <tr key={p.id} className={p.active ? "" : "opacity-50"}>
            <td>{p.images[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={publicUrl(p.images[0].path)} alt="" className="h-10 w-10 rounded object-cover" />}</td>
            <td><Link href={`/admin/products/${p.id}`} className="font-bold text-accent">{p.nameAr}</Link><div className="text-xs text-muted">{p.brand?.name} · {p.category?.nameAr}</div></td>
            <td dir="ltr" className="text-xs">{p.sku}</td>
            <td className="whitespace-nowrap">{money(p.discountPrice ?? p.price, currency, rate, locale)}</td>
            <td className={p.stock <= p.lowStockThreshold && p.availability === "in_stock" ? "font-black text-danger" : ""}>{p.stock}</td>
            <td className="text-xs">{t(`p.av.${p.availability}`)}{!p.active && ` · ${t("c.inactive")}`}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
