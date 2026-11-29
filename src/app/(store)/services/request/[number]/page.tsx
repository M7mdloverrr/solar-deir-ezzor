import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money, pickLocale } from "@/lib/fmt";
import { getRate } from "@/lib/settings";

export default async function ServiceRequestView(props: PageProps<"/services/request/[number]">) {
  const { number } = await props.params;
  const sp = await props.searchParams;
  const [t, { locale, currency }, user] = await Promise.all([getT(), getPrefs(), getUser()]);
  const r = await db.serviceRequest.findUnique({ where: { number: decodeURIComponent(number) }, include: { serviceType: true, technician: { select: { name: true } } } });
  const tok = typeof sp.t === "string" ? sp.t : "";
  const ok = r && ((tok.length === r.accessToken.length && timingSafeEqual(Buffer.from(tok), Buffer.from(r.accessToken))) || (user?.customer?.id && user.customer.id === r.customerId));
  if (!r || !ok) return <div className="container-x py-16 text-center font-bold">{t("o.notFound")}</div>;
  const rate = await getRate();
  return (
    <div className="container-x max-w-2xl space-y-4 py-5">
      {sp.new && <div className="card border-ok/40 bg-ok/5 p-4 font-bold text-ok">✅ {t("svc.sent")}<p className="mt-1 text-sm font-normal text-fg">{t("o.saveLink")}</p></div>}
      <div className="card space-y-2 p-4 text-sm">
        <h1 className="h-title">{t("svc.number")}: <span dir="ltr">{r.number}</span></h1>
        <p><b>{t("svc.type")}:</b> {pickLocale(r.serviceType, "name", locale)}</p>
        <p><b>{t("c.status")}:</b> <span className="badge bg-soft">{t(`svs.${r.status}`)}</span></p>
        {r.preferredDate && <p><b>{t("svc.preferred")}:</b> {fmtDate(r.preferredDate, locale)}</p>}
        {r.appointmentAt && <p><b>{t("svc.appointment")}:</b> {fmtDate(r.appointmentAt, locale)}</p>}
        {r.technician && <p><b>{t("svc.technician")}:</b> {r.technician.name}</p>}
        {r.cost != null && <p><b>{t("svc.cost")}:</b> {money(r.cost, currency, rate, locale)}</p>}
        <p><b>{t("c.address")}:</b> {r.address}</p>
        <p className="whitespace-pre-line"><b>{t("svc.description")}:</b> {r.description}</p>
        <p className="text-xs text-muted">{fmtDate(r.createdAt, locale)}</p>
      </div>
    </div>
  );
}
