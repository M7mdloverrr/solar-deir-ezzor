import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate } from "@/lib/fmt";
import { ActionForm } from "@/components/admin/ActionForm";
import { markAllRead } from "@/app/actions/admin/services";

export default async function Notifications() {
  const u = await requireStaffPage();
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const rows = await db.notification.findMany({ where: { OR: [{ audience: "admins" }, { userId: u.id }] }, orderBy: { createdAt: "desc" }, take: 200 });
  const fill = (s: string, p: string) => { const o = JSON.parse(p || "{}") as Record<string, string>; return s.replace(/\{(\w+)\}/g, (_, k) => (k === "status" && o[k] ? t(`st.${o[k]}`) : o[k] ?? "")); };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="h-title">{t("a.notifications")}</h1><ActionForm action={markAllRead} submit={t("n.markRead")} className="flex">{null}</ActionForm></div>
      {!rows.length && <p className="card p-4 text-muted">{t("n.none")}</p>}
      <ul className="card divide-y divide-line">{rows.map((n) => (
        <li key={n.id} className={`p-3 text-sm ${n.read ? "opacity-60" : "font-bold"}`}>{n.link ? <Link href={n.link} className="hover:text-accent">{fill(t(`n.${n.type}`), n.params)}</Link> : fill(t(`n.${n.type}`), n.params)} <span className="text-xs font-normal text-muted">{fmtDate(n.createdAt, locale)}</span></li>
      ))}</ul>
    </div>
  );
}
