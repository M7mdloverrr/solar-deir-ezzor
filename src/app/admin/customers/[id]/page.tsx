import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money } from "@/lib/fmt";
import { STATUS_COLORS } from "@/lib/orderFlow";
import { ActionForm } from "@/components/admin/ActionForm";
import { activateLogin, resetPassword, saveCustomer, setUserActive } from "@/app/actions/admin/users";

export default async function CustomerDetail(props: PageProps<"/admin/customers/[id]">) {
  await requireStaffPage("customers");
  const { id } = await props.params;
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const c = await db.customer.findUnique({ where: { id }, include: { user: true, orders: { orderBy: { createdAt: "desc" } }, services: { orderBy: { createdAt: "desc" }, include: { serviceType: true } } } });
  if (!c) notFound();
  return (
    <div className="space-y-4">
      <h1 className="h-title">{c.name}</h1>
      <section className="card p-4">
        <ActionForm action={saveCustomer.bind(null, c.id)} submit={t("c.save")} reset={false}>
          <label><span className="label">{t("c.name")}</span><input name="name" defaultValue={c.name} required className="input" /></label>
          <label><span className="label">{t("c.phone")}</span><input name="phone" defaultValue={c.phone} required dir="ltr" className="input" /></label>
          <label><span className="label">{t("co.governorate")}</span><input name="governorate" defaultValue={c.governorate ?? ""} className="input" /></label>
          <label><span className="label">{t("co.city")}</span><input name="city" defaultValue={c.city ?? ""} className="input" /></label>
          <label><span className="label">{t("co.district")}</span><input name="district" defaultValue={c.district ?? ""} className="input" /></label>
          <label><span className="label">{t("co.address")}</span><input name="address" defaultValue={c.address ?? ""} className="input" /></label>
          <label className="col-span-full"><span className="label">{t("a.internalNote")}</span><textarea name="notes" defaultValue={c.notes ?? ""} rows={2} className="input" /></label>
        </ActionForm>
      </section>
      <section className="card space-y-2 p-4">
        <h2 className="font-black">{t("a.hasLogin")}</h2>
        {c.user ? (
          <div className="flex flex-wrap items-start gap-2">
            <span className="badge bg-soft" dir="ltr">{c.user.username ?? c.user.phone}</span>
            <ActionForm action={resetPassword.bind(null, c.user.id)} submit={t("a.resetPassword")} className="flex flex-wrap gap-2">{null}</ActionForm>
            <ActionForm action={setUserActive.bind(null, c.user.id, !c.user.active)} submit={c.user.active ? t("a.disable") : t("a.enable")} className="flex flex-wrap gap-2">{null}</ActionForm>
          </div>
        ) : <ActionForm action={activateLogin.bind(null, c.id)} submit={t("a.activateLogin")} className="flex flex-wrap gap-2">{null}</ActionForm>}
      </section>
      <section className="card overflow-x-auto p-4">
        <h2 className="mb-2 font-black">{t("a.orders")} ({c.orders.length})</h2>
        <table className="table"><tbody>{c.orders.map((o) => <tr key={o.id}><td><Link className="text-accent" dir="ltr" href={`/admin/orders/${o.id}`}>{o.number}</Link></td><td><span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></td><td>{money(o.total, currency, o.exchangeRate, locale)}</td><td className="text-xs">{fmtDate(o.createdAt, locale)}</td></tr>)}</tbody></table>
        {!!c.services.length && <><h2 className="mb-2 mt-4 font-black">{t("a.services")}</h2><ul className="text-sm">{c.services.map((s) => <li key={s.id}><Link className="text-accent" href={`/admin/services/${s.id}`} dir="ltr">{s.number}</Link> · {s.serviceType.nameAr} · {s.status}</li>)}</ul></>}
      </section>
    </div>
  );
}
