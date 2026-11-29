import Link from "next/link";
import { getPrefs, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pickLocale } from "@/lib/fmt";
import { waLink } from "@/lib/phone";
import { LogoMark } from "@/components/Logo";
import { PrefsSwitcher } from "@/components/PrefsSwitcher";
import { CartBadge } from "@/components/CartBadge";
import { IcCart, IcUser, IcHeart, IcHome, IcGrid, IcSearch, IcTool, IcCalc, IcWhatsApp, IcCompare } from "@/components/Icons";
import { InstallHint } from "@/components/InstallHint";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [{ locale }, t, s, user] = await Promise.all([getPrefs(), getT(), getSettings(), getUser()]);
  const cats = await db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { slug: true, nameAr: true, nameEn: true, nameDe: true, icon: true } });
  const pages = await db.page.findMany({ where: { published: true }, select: { slug: true, titleAr: true, titleEn: true, titleDe: true } });
  const storeName = pickLocale(s, "storeName", locale);
  const panel = user && (user.role === "admin" || user.role === "staff") ? "/admin" : user?.role === "rep" ? "/rep" : null;
  return (
    <div className="flex min-h-dvh flex-col pb-16 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-card/95 backdrop-blur no-print" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="bg-primary text-primary-fg">
          <div className="container-x flex h-8 items-center justify-between gap-2 text-xs">
            <span className="truncate font-bold text-gold">{pickLocale(s, "slogan", locale)}</span>
            <div className="flex items-center gap-3">
              <a href={`tel:${s.phone.replace(/\s/g, "")}`} dir="ltr" className="hidden sm:inline">{s.phone}</a>
              {panel && <Link href={panel} className="rounded bg-gold px-2 py-0.5 font-bold text-gold-fg">{t(panel === "/admin" ? "nav.admin" : "nav.rep")}</Link>}
            </div>
          </div>
        </div>
        <div className="container-x flex items-center gap-3 py-2">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label={storeName}>
            <LogoMark className="h-10 w-10 sm:h-11 sm:w-11" />
            <div className="hidden leading-tight sm:block">
              <div className="text-sm font-black text-primary dark:text-fg">SOLAR DEIR EZZOR</div>
              <div className="text-[11px] font-bold text-muted">{t("app.name")}</div>
            </div>
          </Link>
          <form action="/products" className="relative flex-1">
            <input name="q" className="input !rounded-full !py-2 ps-9" placeholder={t("c.searchPlaceholder")} aria-label={t("c.search")} />
            <IcSearch className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          </form>
          <nav className="flex items-center gap-1">
            <Link href="/compare" className="hidden rounded-full p-2 hover:bg-soft md:block" aria-label={t("nav.compare")}><IcCompare /></Link>
            <Link href="/favorites" className="hidden rounded-full p-2 hover:bg-soft md:block" aria-label={t("nav.favorites")}><IcHeart /></Link>
            <Link href={user ? "/account" : "/login"} className="hidden rounded-full p-2 hover:bg-soft md:block" aria-label={t("nav.account")}><IcUser /></Link>
            <Link href="/cart" className="relative rounded-full p-2 hover:bg-soft" aria-label={t("nav.cart")}><IcCart /><CartBadge /></Link>
          </nav>
        </div>
        <div className="container-x flex items-center justify-between gap-3 pb-2">
          <nav className="no-scrollbar flex gap-1 overflow-x-auto text-sm font-bold">
            <Link href="/categories" className="shrink-0 rounded-full bg-soft px-3 py-1.5">{t("nav.categories")}</Link>
            {cats.map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`} className="shrink-0 rounded-full px-3 py-1.5 hover:bg-soft">
                {c.icon} {pickLocale(c, "name", locale)}
              </Link>
            ))}
            <Link href="/services" className="shrink-0 rounded-full px-3 py-1.5 hover:bg-soft">🛠️ {t("nav.services")}</Link>
            <Link href="/calculator" className="shrink-0 rounded-full px-3 py-1.5 hover:bg-soft">🧮 {t("nav.calculator")}</Link>
          </nav>
          <div className="hidden shrink-0 lg:block"><PrefsSwitcher /></div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-10 bg-primary text-primary-fg no-print">
        <div className="container-x grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2"><LogoMark /><div><div className="font-black">SOLAR DEIR EZZOR</div><div className="text-xs text-gold">{pickLocale(s, "slogan", locale)}</div></div></div>
            <p className="mt-3 text-sm opacity-85">{pickLocale(s, "aboutShort", locale)}</p>
          </div>
          <div>
            <h3 className="mb-3 font-bold text-gold">{t("f.contactOrder")}</h3>
            <ul className="space-y-1.5 text-sm opacity-90">
              <li><a href={`tel:${s.phone.replace(/\s/g, "")}`} dir="ltr">{s.phone}</a></li>
              <li><a href={waLink(s.whatsapp)} target="_blank" rel="noopener">WhatsApp</a></li>
              <li><a href={`mailto:${s.email}`}>{s.email}</a></li>
              <li>{pickLocale(s, "address", locale)}</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-bold text-gold">{t("nav.policies")}</h3>
            <ul className="space-y-1.5 text-sm opacity-90">
              <li><Link href="/faq">{t("nav.faq")}</Link></li>
              <li><Link href="/contact">{t("nav.contact")}</Link></li>
              {pages.map((pg) => <li key={pg.slug}><Link href={`/p/${pg.slug}`}>{pickLocale(pg, "title", locale)}</Link></li>)}
              <li><Link href="/track">{t("nav.trackOrder")}</Link></li>
            </ul>
          </div>
          <div className="space-y-3">
            <PrefsSwitcher />
            <InstallHint />
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs opacity-75">© {new Date().getFullYear()} SOLAR DEIR EZZOR – {t("f.rights")}</div>
      </footer>

      <a href={waLink(s.whatsapp)} target="_blank" rel="noopener" aria-label="WhatsApp" className="fixed bottom-20 end-4 z-40 grid h-13 w-13 place-items-center rounded-full bg-[#25d366] p-3 text-white shadow-lg md:bottom-6 no-print">
        <IcWhatsApp className="h-7 w-7" />
      </a>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-card text-[11px] font-bold md:hidden no-print" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <Link href="/" className="flex flex-col items-center gap-0.5 py-2"><IcHome />{t("nav.home")}</Link>
        <Link href="/categories" className="flex flex-col items-center gap-0.5 py-2"><IcGrid />{t("nav.categories")}</Link>
        <Link href="/services" className="flex flex-col items-center gap-0.5 py-2"><IcTool />{t("nav.services")}</Link>
        <Link href="/calculator" className="flex flex-col items-center gap-0.5 py-2"><IcCalc />{t("nav.calculator")}</Link>
        <Link href={user ? "/account" : "/login"} className="flex flex-col items-center gap-0.5 py-2"><IcUser />{t("nav.account")}</Link>
      </nav>
    </div>
  );
}
