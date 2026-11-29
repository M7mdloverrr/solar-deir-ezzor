import Link from "next/link";
import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { cards, discountWhere } from "@/lib/catalog";
import { publicUrl } from "@/lib/storage";
import { pickLocale } from "@/lib/fmt";
import { waLink } from "@/lib/phone";
import { HOME_SECTION_KEYS } from "@/lib/homeSections";
import { ProductCard } from "@/components/ProductCard";
import { BannerSlider } from "@/components/BannerSlider";

export const dynamic = "force-dynamic";


function Row({ title, href, more, children }: { title: string; href?: string; more?: string; children: React.ReactNode }) {
  return (
    <section className="container-x mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="h-title flex items-center gap-2"><span className="h-6 w-1.5 rounded bg-gold" />{title}</h2>
        {href && <Link href={href} className="text-sm font-bold text-accent">{more}</Link>}
      </div>
      {children}
    </section>
  );
}

export default async function Home() {
  const [{ locale }, t, s] = await Promise.all([getPrefs(), getT(), getSettings()]);
  const sections = await db.homeSection.findMany({ orderBy: { sortOrder: "asc" } });
  const order = sections.length ? sections.filter((x) => x.enabled).map((x) => x.key) : [...HOME_SECTION_KEYS];
  const grid = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5";

  const blocks: Record<string, () => Promise<React.ReactNode>> = {
    banners: async () => {
      const b = await db.banner.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
      return (
        <section className="container-x mt-4">
          <BannerSlider slides={b.map((x) => ({ id: x.id, image: publicUrl(x.image)!, title: pickLocale(x, "title", locale), subtitle: pickLocale(x, "subtitle", locale), link: x.link }))} />
        </section>
      );
    },
    categories: async () => {
      const c = await db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" } });
      return (
        <Row title={t("home.categories")}>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {c.map((x) => (
              <Link key={x.id} href={`/c/${x.slug}`} className="card flex flex-col items-center gap-1 p-2 text-center hover:border-accent">
                {x.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={publicUrl(x.image)!} alt="" loading="lazy" className="h-14 w-14 rounded-xl object-cover" />
                ) : (
                  <span className="grid h-14 w-14 place-items-center rounded-xl bg-soft text-3xl">{x.icon}</span>
                )}
                <span className="text-[11px] font-bold leading-4 sm:text-xs">{pickLocale(x, "name", locale)}</span>
              </Link>
            ))}
          </div>
        </Row>
      );
    },
    latest: async () => {
      const p = await cards({ availability: { not: "coming_soon" } }, { createdAt: "desc" }, 10);
      return p.length ? <Row more={t("home.viewAll")} title={t("home.latest")} href="/products?sort=new"><div className={grid}>{p.map((x) => <ProductCard key={x.id} p={x} />)}</div></Row> : null;
    },
    discounted: async () => {
      const p = await cards(discountWhere(), { updatedAt: "desc" }, 10);
      return p.length ? <Row more={t("home.viewAll")} title={t("home.discounted")} href="/products?discount=1"><div className={grid}>{p.map((x) => <ProductCard key={x.id} p={x} />)}</div></Row> : null;
    },
    best: async () => {
      const p = await cards({ availability: { not: "coming_soon" } }, [{ soldCount: "desc" }, { featured: "desc" }], 10);
      return p.length ? <Row more={t("home.viewAll")} title={t("home.best")} href="/products?sort=best"><div className={grid}>{p.map((x) => <ProductCard key={x.id} p={x} />)}</div></Row> : null;
    },
    soon: async () => {
      const p = await cards({ availability: "coming_soon" }, { createdAt: "desc" }, 10);
      return p.length ? <Row more={t("home.viewAll")} title={t("home.soon")} href="/products?av=coming_soon"><div className={grid}>{p.map((x) => <ProductCard key={x.id} p={x} />)}</div></Row> : null;
    },
    brands: async () => {
      const b = await db.brand.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
      return b.length ? (
        <Row title={t("home.brands")}>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {b.map((x) => (
              <Link key={x.id} href={`/products?brand=${x.slug}`} className="card shrink-0 px-5 py-3 text-sm font-black text-primary hover:border-accent dark:text-fg">
                {x.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={publicUrl(x.logo)!} alt={x.name} className="h-8" loading="lazy" />
                ) : x.name}
              </Link>
            ))}
          </div>
        </Row>
      ) : null;
    },
    services: async () => {
      const sv = await db.serviceType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
      return (
        <Row title={t("home.services")}>
          <div className="overflow-hidden rounded-2xl p-5 text-white sm:p-8" style={{ background: "var(--hero)" }}>
            <p className="mb-4 max-w-2xl text-sm opacity-90 sm:text-base">{t("home.servicesSub")}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {sv.map((x) => (
                <Link key={x.id} href={`/services?type=${x.key}`} className="rounded-xl bg-white/10 p-3 text-center text-sm font-bold backdrop-blur hover:bg-white/20">
                  <div className="text-2xl">{x.icon}</div>
                  {pickLocale(x, "name", locale)}
                </Link>
              ))}
            </div>
            <Link href="/services" className="btn-gold mt-5">{t("svc.title")}</Link>
          </div>
        </Row>
      );
    },
    calculator: async () => (
      <section className="container-x mt-8">
        <Link href="/calculator" className="card flex items-center gap-4 border-gold/60 bg-gold/10 p-5 hover:border-gold">
          <span className="text-4xl">🧮</span>
          <div className="flex-1">
            <div className="text-lg font-black">{t("home.calcCta")}</div>
            <div className="text-sm text-muted">{t("home.calcCtaSub")}</div>
          </div>
          <span className="btn-primary hidden sm:inline-flex">{t("nav.calculator")}</span>
        </Link>
      </section>
    ),
    info: async () => {
      const pub = new Set((await db.page.findMany({ where: { published: true }, select: { slug: true } })).map((x) => x.slug));
      return (
      <Row title={t("home.info")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card p-4"><div className="mb-1 text-2xl">🚚</div><h3 className="font-bold">{t("home.shipping")}</h3><p className="mt-1 text-sm text-muted">{pickLocale(s, "shippingInfo", locale)}</p>{pub.has("shipping") && <Link href="/p/shipping" className="mt-2 inline-block text-sm font-bold text-accent">{t("c.details")}</Link>}</div>
          <div className="card p-4"><div className="mb-1 text-2xl">🛡️</div><h3 className="font-bold">{t("home.warranty")}</h3><p className="mt-1 text-sm text-muted">{pickLocale(s, "warrantyInfo", locale)}</p>{pub.has("warranty") && <Link href="/p/warranty" className="mt-2 inline-block text-sm font-bold text-accent">{t("c.details")}</Link>}</div>
          <div className="card p-4"><div className="mb-1 text-2xl">🏢</div><h3 className="font-bold">{t("home.company")}</h3><p className="mt-1 text-sm text-muted">{pickLocale(s, "aboutShort", locale)}</p>
            <a href={waLink(s.whatsapp)} target="_blank" rel="noopener" className="btn-wa btn-sm mt-2">{t("home.waCta")}</a></div>
        </div>
      </Row>
      );
    },
  };

  const rendered = await Promise.all(order.filter((k) => blocks[k]).map(async (k) => ({ k, node: await blocks[k]() })));
  return <div className="pb-6">{rendered.map(({ k, node }) => <div key={k}>{node}</div>)}</div>;
}
