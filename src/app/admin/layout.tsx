import Link from "next/link";
import { requireStaffPage } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { getT } from "@/i18n/server";
import { db } from "@/lib/db";
import { AdminNav, ADMIN_NAV } from "@/components/admin/AdminNav";
import { PrefsSwitcher } from "@/components/PrefsSwitcher";
import { logoutAction } from "@/app/actions/auth";
import { LogoMark } from "@/components/Logo";

export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaffPage();
  const t = await getT();
  const items = ADMIN_NAV.filter((i) => !i.perm || hasPerm(u, i.perm));
  const unread = await db.notification.count({ where: { read: false, OR: [{ audience: "admins" }, { userId: u.id }] } });
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-card px-3 py-2">
        <Link href="/admin" className="flex items-center gap-2 font-black"><LogoMark className="h-8 w-8" />{t("a.panel")}</Link>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/admin/notifications" className="btn-ghost !px-2 !py-1">🔔 {unread > 0 && <span className="badge bg-danger text-white">{unread}</span>}</Link>
          <PrefsSwitcher />
          <Link href="/" className="btn-ghost !px-2 !py-1">{t("a.toStore")}</Link>
          <span className="hidden sm:inline">{u.name}</span>
          <form action={logoutAction}><button className="btn-ghost !px-2 !py-1">{t("nav.logout")}</button></form>
        </div>
      </header>
      <div className="lg:flex">
        <aside className="border-b border-line bg-card lg:sticky lg:top-12 lg:h-[calc(100dvh-3rem)] lg:w-56 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-e"><AdminNav items={items} t={t} /></aside>
        <main className="min-w-0 flex-1 p-3 sm:p-5">{children}</main>
      </div>
    </div>
  );
}
