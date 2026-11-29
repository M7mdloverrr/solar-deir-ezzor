import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate } from "@/lib/fmt";
import Link from "next/link";

export default async function Audit(props: PageProps<"/admin/audit">) {
  await requireStaffPage("audit");
  const sp = await props.searchParams;
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const fin = sp.financial === "1";
  const rows = await db.auditLog.findMany({ where: fin ? { financial: true } : {}, orderBy: { createdAt: "desc" }, take: 300, include: { user: { select: { name: true } } } });
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.audit")}</h1>
      <div className="flex gap-2"><Link className={`badge ${!fin ? "bg-accent text-white" : "bg-soft"}`} href="?">{t("c.all")}</Link><Link className={`badge ${fin ? "bg-accent text-white" : "bg-soft"}`} href="?financial=1">{t("a.finance")}</Link></div>
      <div className="card overflow-x-auto"><table className="table text-xs"><tbody>{rows.map((r) => (
        <tr key={r.id}><td className="whitespace-nowrap">{fmtDate(r.createdAt, locale)}</td><td>{r.user?.name ?? "—"}</td><td className="font-bold" dir="ltr">{r.action}{r.financial && " 💰"}</td><td dir="ltr">{r.entity} {r.entityId?.slice(-8)}</td><td dir="ltr" className="max-w-md break-all text-muted">{r.details}</td></tr>
      ))}</tbody></table></div>
    </div>
  );
}
