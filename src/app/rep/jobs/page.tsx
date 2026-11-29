import { db } from "@/lib/db";
import { requireRepPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, pickLocale } from "@/lib/fmt";
import { publicUrl } from "@/lib/storage";
import { waLink } from "@/lib/phone";
import { ActionForm } from "@/components/admin/ActionForm";
import { techSetStatus } from "@/app/actions/admin/services";

export default async function Jobs() {
  const u = await requireRepPage();
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const jobs = await db.serviceRequest.findMany({ where: { technicianId: u.id, status: { notIn: ["cancelled"] } }, orderBy: [{ appointmentAt: "asc" }], include: { serviceType: true } });
  return (
    <div className="space-y-3">
      {!jobs.length && <p className="card p-4 text-muted">{t("r.noOrders")}</p>}
      {jobs.map((j) => (
        <section key={j.id} className="card space-y-1 p-3 text-sm">
          <div className="flex justify-between"><b dir="ltr">{j.number}</b><span className="badge bg-soft">{t(`svs.${j.status}`)}</span></div>
          <p className="font-bold">{j.serviceType.icon} {pickLocale(j.serviceType, "name", locale)}</p>
          <p>{j.name} · {j.address}</p>
          {j.appointmentAt && <p>📅 {fmtDate(j.appointmentAt, locale)}</p>}
          <p className="whitespace-pre-wrap text-muted">{j.description}</p>
          <div className="flex flex-wrap gap-2">{(JSON.parse(j.photos || "[]") as string[]).map((p) => <a key={p} href={publicUrl(p)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(p)} alt="" className="h-16 w-16 rounded object-cover" /></a>)}</div>
          <div className="flex flex-wrap gap-2"><a className="btn-primary !py-1" href={`tel:+${j.phone}`}>📞 {t("c.call")}</a><a className="btn-wa !py-1" target="_blank" rel="noopener" href={waLink(j.phone, j.number)}>{t("c.whatsapp")}</a>
            {["new", "reviewing", "scheduled"].includes(j.status) && <ActionForm action={techSetStatus.bind(null, j.id, "in_progress")} submit={`→ ${t("svs.in_progress")}`} className="flex">{null}</ActionForm>}
            {["in_progress", "scheduled"].includes(j.status) && <ActionForm action={techSetStatus.bind(null, j.id, "completed")} submit={`→ ${t("svs.completed")}`} className="flex">{null}</ActionForm>}
          </div>
        </section>
      ))}
    </div>
  );
}
