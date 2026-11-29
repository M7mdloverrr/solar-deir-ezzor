import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { cards, effectiveAvailability, parseSpecs } from "@/lib/catalog";
import { effectivePrice } from "@/lib/money";
import { publicUrl } from "@/lib/storage";
import { pickLocale } from "@/lib/fmt";
import { translate } from "@/i18n/dict";
import { ProductCard, AV_COLORS } from "@/components/ProductCard";
import { ProductBuyBox } from "@/components/ProductBuyBox";
import { Gallery } from "@/components/Gallery";
import { Price } from "@/components/Price";

async function load(slug: string) {
  return db.product.findFirst({
    where: { slug: decodeURIComponent(slug), active: true },
    include: { images: { orderBy: { sortOrder: "asc" } }, brand: true, category: true },
  });
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  const { locale } = await getPrefs();
  if (!p) return {};
  return { title: pickLocale(p, "name", locale), description: pickLocale(p, "desc", locale).slice(0, 160) };
}

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) {
    // content pages share the /p/ prefix (e.g. /p/shipping)
    const { default: ContentPage } = await import("@/components/ContentPage");
    return <ContentPage slug={decodeURIComponent(slug)} />;
  }
  const [{ locale }, t, s] = await Promise.all([getPrefs(), getT(), getSettings()]);
  const name = pickLocale(p, "name", locale);
  const final = effectivePrice(p);
  const av = effectiveAvailability(p);
  const specs = parseSpecs(p.specs);
  const related = await cards({ categoryId: p.categoryId, id: { not: p.id } }, { soldCount: "desc" }, 5);
  const warranty = pickLocale(p, "warranty", locale);
  const specLabel = (k: string) => {
    const tr = translate(locale, `spec.${k}`);
    return tr === `spec.${k}` ? k : tr;
  };
  return (
    <div className="container-x py-5">
      <div className="mb-3 text-sm text-muted">
        <Link href="/">{t("nav.home")}</Link>
        {p.category && <> / <Link href={`/c/${p.category.slug}`}>{pickLocale(p.category, "name", locale)}</Link></>}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Gallery images={p.images.map((i) => publicUrl(i.path))} alt={name} />
        <div className="space-y-4">
          {p.brand && <Link href={`/products?brand=${p.brand.slug}`} className="text-sm font-black uppercase text-accent">{p.brand.name}</Link>}
          <h1 className="text-2xl font-black leading-snug sm:text-3xl">{name}</h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span>{t("p.sku")}: <b dir="ltr">{p.sku}</b></span>
            {p.model && <span>{t("p.model")}: <b dir="ltr">{p.model}</b></span>}
          </div>
          <div className="flex items-end gap-3">
            <Price usd={final} className="text-3xl font-black text-primary dark:text-accent" />
            {final < p.price && <Price usd={p.price} className="pb-1 text-muted line-through" />}
          </div>
          <span className={`badge ${AV_COLORS[av]}`}>{t(`p.av.${av}`)}</span>
          {warranty && <p className="text-sm">🛡️ {t("p.warranty")}: <b>{warranty}</b></p>}
          <ProductBuyBox
            line={{ id: p.id, slug: p.slug, sku: p.sku, nameAr: p.nameAr, nameEn: p.nameEn, nameDe: p.nameDe, price: final, image: publicUrl(p.images[0]?.path) || null, availability: av }}
            whatsapp={s.whatsapp}
          />
          {p.datasheet && <a href={publicUrl(p.datasheet)} target="_blank" rel="noopener" className="btn-ghost">📄 {t("p.datasheet")}</a>}
        </div>
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {specs.length > 0 && (
          <section className="card overflow-hidden">
            <h2 className="border-b border-line bg-soft px-4 py-3 font-black">{t("p.specs")}</h2>
            <table className="table">
              <tbody>{specs.map((sp, i) => <tr key={i}><th className="w-1/3">{specLabel(sp.key)}</th><td dir="auto">{sp.value}</td></tr>)}</tbody>
            </table>
          </section>
        )}
        {pickLocale(p, "desc", locale) && (
          <section className="card p-4">
            <h2 className="mb-2 font-black">{t("p.description")}</h2>
            <div className="prose-c text-sm">{pickLocale(p, "desc", locale)}</div>
          </section>
        )}
      </div>
      {related.length > 0 && (
        <section className="mt-8">
          <h2 className="h-title mb-3">{t("p.related")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}
    </div>
  );
}
