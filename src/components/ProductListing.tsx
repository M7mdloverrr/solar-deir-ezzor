import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { cards, discountWhere } from "@/lib/catalog";
import { pickLocale } from "@/lib/fmt";
import { toLatinDigits } from "@/lib/phone";
import { ProductCard } from "./ProductCard";

const PAGE = 24;
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function ProductListing({ sp, categoryIds, basePath, title }: { sp: SP; categoryIds?: string[]; basePath: string; title: string }) {
  const t = await getT();
  const q = toLatinDigits(one(sp.q).trim());
  const brand = one(sp.brand);
  const av = one(sp.av);
  const sort = one(sp.sort) || "new";
  const discount = one(sp.discount) === "1";
  const stock = one(sp.stock) === "1";
  const min = parseFloat(one(sp.min));
  const max = parseFloat(one(sp.max));
  const page = Math.max(1, parseInt(one(sp.page)) || 1);

  const and: Prisma.ProductWhereInput[] = [];
  if (categoryIds) and.push({ categoryId: { in: categoryIds } });
  if (q)
    for (const w of q.split(/\s+/).slice(0, 5))
      and.push({ OR: [{ nameAr: { contains: w } }, { nameEn: { contains: w } }, { nameDe: { contains: w } }, { sku: { contains: w } }, { model: { contains: w } }, { brand: { name: { contains: w } } }, { specs: { contains: w } }] });
  if (brand) and.push({ brand: { slug: brand } });
  if (av) and.push({ availability: av });
  if (stock) and.push({ availability: "in_stock", stock: { gt: 0 } });
  if (discount) and.push(discountWhere());
  if (!isNaN(min)) and.push({ price: { gte: min } });
  if (!isNaN(max)) and.push({ price: { lte: max } });
  const where: Prisma.ProductWhereInput = { active: true, AND: and };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    sort === "priceAsc" ? [{ price: "asc" }] : sort === "priceDesc" ? [{ price: "desc" }] : sort === "best" ? [{ soldCount: "desc" }] : [{ createdAt: "desc" }];

  const [items, total, brands] = await Promise.all([
    cards(where, orderBy, PAGE, (page - 1) * PAGE),
    db.product.count({ where }),
    db.brand.findMany({ where: { active: true, products: { some: categoryIds ? { categoryId: { in: categoryIds }, active: true } : { active: true } } }, orderBy: { sortOrder: "asc" } }),
  ]);
  const pages = Math.ceil(total / PAGE);
  const link = (patch: Record<string, string | number | null>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v) u.set(k, v);
    for (const [k, v] of Object.entries(patch)) v === null || v === "" ? u.delete(k) : u.set(k, String(v));
    const s = u.toString();
    return basePath + (s ? "?" + s : "");
  };

  return (
    <div className="container-x py-5">
      <h1 className="h-title mb-4">{title}</h1>
      <form className="card mb-4 grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 lg:grid-cols-8" action={basePath}>
        <input name="q" defaultValue={q} placeholder={t("c.search")} className="input col-span-2" />
        <select name="brand" defaultValue={brand} className="input">
          <option value="">{t("p.brand")}: {t("c.all")}</option>
          {brands.map((b) => <option key={b.id} value={b.slug}>{b.name}</option>)}
        </select>
        <select name="av" defaultValue={av} className="input">
          <option value="">{t("p.availability")}: {t("c.all")}</option>
          {["in_stock", "preorder", "out_of_stock", "coming_soon"].map((a) => <option key={a} value={a}>{t(`p.av.${a}`)}</option>)}
        </select>
        <input name="min" type="number" min="0" step="any" defaultValue={one(sp.min)} placeholder={t("p.minPrice")} className="input" />
        <input name="max" type="number" min="0" step="any" defaultValue={one(sp.max)} placeholder={t("p.maxPrice")} className="input" />
        <select name="sort" defaultValue={sort} className="input">
          {["new", "best", "priceAsc", "priceDesc"].map((s) => <option key={s} value={s}>{t(`p.sort.${s}`)}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <button className="btn-primary flex-1">{t("c.filter")}</button>
          <Link href={basePath} className="btn-ghost">{t("c.reset")}</Link>
        </div>
        <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="discount" value="1" defaultChecked={discount} />{t("p.onlyDiscount")}</label>
        <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="stock" value="1" defaultChecked={stock} />{t("p.onlyStock")}</label>
      </form>
      <p className="mb-3 text-sm text-muted">{t("p.results", { n: total })}</p>
      {items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      ) : (
        <div className="card p-10 text-center text-muted">{t("p.noResults")}</div>
      )}
      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          {page > 1 && <Link className="btn-ghost" href={link({ page: page - 1 })}>{t("c.prev")}</Link>}
          <span className="text-sm">{t("c.page")} {page} {t("c.of")} {pages}</span>
          {page < pages && <Link className="btn-ghost" href={link({ page: page + 1 })}>{t("c.next")}</Link>}
        </div>
      )}
    </div>
  );
}

export async function SubcategoryChips({ parentId }: { parentId: string }) {
  const { locale } = await getPrefs();
  const subs = await db.category.findMany({ where: { parentId, active: true }, orderBy: { sortOrder: "asc" } });
  if (!subs.length) return null;
  return (
    <div className="container-x no-scrollbar -mb-2 flex gap-2 overflow-x-auto pt-4">
      {subs.map((s) => (
        <Link key={s.id} href={`/c/${s.slug}`} className="card shrink-0 px-3 py-1.5 text-sm font-bold hover:border-accent">{s.icon} {pickLocale(s, "name", locale)}</Link>
      ))}
    </div>
  );
}
