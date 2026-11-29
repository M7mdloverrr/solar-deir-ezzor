import Link from "next/link";
import { requireRepPage } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { getT } from "@/i18n/server";
import { PrefsSwitcher } from "@/components/PrefsSwitcher";
import { logoutAction } from "@/app/actions/auth";
import { LogoMark } from "@/components/Logo";

export const metadata = { title: "Rep", robots: { index: false } };

export default async function RepLayout({ children }: { children: React.ReactNode }) {
  const u = await requireRepPage();
  const t = await getT();
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 border-b border-line bg-card px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <Link href="/rep" className="flex items-center gap-2 font-black"><LogoMark className="h-8 w-8" />{t("r.title")}</Link>
          <div className="flex items-center gap-2 text-sm"><span className="hidden sm:inline">{u.name}</span><PrefsSwitcher compact /><form action={logoutAction}><button className="btn-ghost !px-2 !py-1">{t("nav.logout")}</button></form></div>
        </div>
        <nav className="mt-2 flex gap-2 text-sm font-bold"><Link className="btn-ghost !py-1" href="/rep">{t("r.myOrders")}</Link><Link className="btn-ghost !py-1" href="/rep/cash">{t("r.myCash")}</Link>{hasPerm(u, "rep_services") && <Link className="btn-ghost !py-1" href="/rep/jobs">{t("r.jobs")}</Link>}</nav>
      </header>
      <main className="mx-auto max-w-3xl p-3">{children}</main>
    </div>
  );
}
