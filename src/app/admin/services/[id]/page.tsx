import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, pickLocale } from "@/lib/fmt";
import { publicUrl } from "@/lib/storage";
import { waLink } from "@/lib/phone";
import { ActionForm } from "@/components/admin/ActionForm";
import { updateService } from "@/app/actions/admin/services";

const local = (d: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export default async function ServiceDetail(props: PageProps<"/admin/services/[id]">) {
  await requireStaffPage("services");
  const { id } = await props.params;
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const r = await db.serviceRequest.findUnique({ where: { id }, include: { serviceType: true } });
  if (!r) notFound();
  const techs = await db.user.findMany({ where: { active: true, role: { in: ["rep", "staff", "admin"] } }, select: { id: true, name: true, role: true } });
  const photos: string[] = JSON.parse(r.photos || "[]");
  return (
    <div className="space-y-4">
      <h1 className="h-title" dir="ltr">{r.number}</h1>
      <section className="card space-y-1 p-4 text-sm">
        <p className="text-base font-black">{r.serviceType.icon} {pickLocale(r.serviceType, "name", locale)}</p>
        <p><b>{r.name}</b> · <span dir="ltr">{r.phone}</span> <a className="btn-wa ms-2 !py-0.5" target="_blank" rel="noopener" href={waLink(r.phone, r.number)}>{t("c.whatsapp")}</a></p>
        <p>{[r.governorate, r.address].filter(Boolean).join("، ")}</p>
        <p className="whitespace-pre-wrap rounded-lg bg-soft p-2">{r.description}</p>
        {r.preferredDate && <p>{t("svc.preferred")}: {fmtDate(r.preferredDate, locale)}</p>}
        <div className="flex flex-wrap gap-2">{photos.map((p) => <a key={p} href={publicUrl(p)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(p)} alt="" className="h-24 w-24 rounded border border-line object-cover" /></a>)}</div>
      </section>
      <section className="card p-4">
        <ActionForm action={updateService.bind(null, r.id)} submit={t("c.save")} reset={false}>
          <label><span className="label">{t("c.status")}</span><select name="status" defaultValue={r.status} className="input">{["new", "reviewing", "scheduled", "in_progress", "completed", "cancelled"].map((s) => <option key={s} value={s}>{t(`svs.${s}`)}</option>)}</select></label>
          <label><span className="label">{t("svc.technician")}</span><select name="technicianId" defaultValue={r.technicianId ?? ""} className="input"><option value="">—</option>{techs.map((x) => <option key={x.id} value={x.id}>{x.name} ({t(`a.role.${x.role}`)})</option>)}</select></label>
          <label><span className="label">{t("svc.appointment")}</span><input type="datetime-local" name="appointmentAt" defaultValue={local(r.appointmentAt)} className="input" /></label>
          <label><span className="label">{t("svc.cost")} (USD)</span><input type="number" step="any" name="cost" defaultValue={r.cost ?? ""} className="input" /></label>
          <label className="sm:col-span-2"><span className="label">{t("a.internalNote")}</span><textarea name="adminNotes" defaultValue={r.adminNotes ?? ""} rows={2} className="input" /></label>
        </ActionForm>
      </section>
    </div>
  );
}
