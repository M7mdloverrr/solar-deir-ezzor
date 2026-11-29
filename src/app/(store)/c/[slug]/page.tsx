import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrefs, getT } from "@/i18n/server";
import { categoryIdsWithChildren } from "@/lib/catalog";
import { db } from "@/lib/db";
import { pickLocale } from "@/lib/fmt";
import { ProductListing, SubcategoryChips } from "@/components/ProductListing";

export default async function CategoryPage({ params, searchParams }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const [{ locale }, t, r] = await Promise.all([getPrefs(), getT(), categoryIdsWithChildren(decodeURIComponent(slug))]);
  if (!r || !r.cat.active) notFound();
  const parent = r.cat.parentId ? await db.category.findUnique({ where: { id: r.cat.parentId } }) : null;
  return (
    <>
      <div className="container-x pt-4 text-sm text-muted">
        <Link href="/">{t("nav.home")}</Link> / <Link href="/categories">{t("nav.categories")}</Link>
        {parent && <> / <Link href={`/c/${parent.slug}`}>{pickLocale(parent, "name", locale)}</Link></>}
      </div>
      <SubcategoryChips parentId={r.cat.id} />
      <ProductListing sp={await searchParams} categoryIds={r.ids} basePath={`/c/${r.cat.slug}`} title={`${r.cat.icon ?? ""} ${pickLocale(r.cat, "name", locale)}`} />
    </>
  );
}
