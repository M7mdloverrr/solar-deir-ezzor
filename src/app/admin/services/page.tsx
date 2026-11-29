import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, pickLocale } from "@/lib/fmt";

export default async function Services(props: PageProps<"/admin/services">) {
  await requireStaffPage("services");
  const sp = await props.searchParams;
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const st = typeof sp.status === "string" ? sp.status : "";
  const rows = await db.serviceRequest.findMany({ where: st ? { status: st } : {}, orderBy: { createdAt: "desc" }, take: 200, include: { serviceType: true, technician: { select: { name: true } } } });
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.services")} ({rows.length})</h1>
      <div className="flex flex-wrap gap-1">{["", "new", "reviewing", "scheduled", "in_progress", "completed", "cancelled"].map((s) => <Link key={s} href={s ? `?status=${s}` : "?"} className={`badge ${st === s ? "bg-accent text-white" : "bg-soft"}`}>{s ? t(`svs.${s}`) : t("c.all")}</Link>)}</div>
      <div className="card overflow-x-auto"><table className="table"><tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link href={`/admin/services/${r.id}`} className="font-bold text-accent" dir="ltr">{r.number}</Link><div className="text-xs text-muted">{fmtDate(r.createdAt, locale)}</div></td>
          <td>{r.serviceType.icon} {pickLocale(r.serviceType, "name", locale)}</td>
          <td>{r.name}<div className="text-xs" dir="ltr">{r.phone}</div></td>
          <td><span className="badge bg-soft">{t(`svs.${r.status}`)}</span></td>
          <td className="text-xs">{r.technician?.name ?? "—"}{r.appointmentAt && <div>{fmtDate(r.appointmentAt, locale)}</div>}</td>
        </tr>
      ))}</tbody></table></div>
    </div>
  );
}
