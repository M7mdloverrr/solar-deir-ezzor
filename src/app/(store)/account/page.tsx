import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money } from "@/lib/fmt";
import { STATUS_COLORS } from "@/lib/orderFlow";
import { logoutAction } from "@/app/actions/auth";

export default async function Account() {
  const u = await getUser();
  if (!u) redirect("/login?next=/account");
  if (u.role !== "customer") redirect(u.role === "rep" ? "/rep" : "/admin");
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const cid = u.customer?.id;
  const [orders, services] = cid
    ? await Promise.all([
        db.order.findMany({ where: { customerId: cid }, orderBy: { createdAt: "desc" }, take: 50, select: { number: true, status: true, paymentStatus: true, total: true, exchangeRate: true, createdAt: true } }),
        db.serviceRequest.findMany({ where: { customerId: cid }, orderBy: { createdAt: "desc" }, take: 20, include: { serviceType: true } }),
      ])
    : [[], []];
  return (
    <div className="container-x space-y-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h-title">{t("acc.title")}: {u.name}</h1>
        <div className="flex gap-2">
          <Link href="/account/password" className="btn-ghost">{t("auth.changePassword")}</Link>
          <form action={logoutAction}><button className="btn-ghost">{t("nav.logout")}</button></form>
        </div>
      </div>
      <section className="card p-4">
        <h2 className="mb-2 font-black">{t("acc.orders")}</h2>
        {!orders.length ? <p className="text-sm text-muted">{t("acc.noOrders")}</p> : (
          <div className="overflow-x-auto"><table className="table"><tbody>
            {orders.map((o) => (
              <tr key={o.number}>
                <td><Link className="font-bold text-accent" dir="ltr" href={`/order/${o.number}`}>{o.number}</Link><div className="text-xs text-muted">{fmtDate(o.createdAt, locale)}</div></td>
                <td><span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></td>
                <td className="text-xs">{t(`ps.${o.paymentStatus}`)}</td>
                <td className="font-bold whitespace-nowrap">{money(o.total, currency, o.exchangeRate, locale)}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </section>
      <section className="card p-4">
        <h2 className="mb-2 font-black">{t("acc.services")}</h2>
        {!services.length ? <p className="text-sm text-muted">—</p> : (
          <ul className="space-y-1 text-sm">{services.map((s) => <li key={s.id}><Link className="font-bold text-accent" href={`/services/request/${s.number}?t=${s.accessToken}`}>{s.number}</Link> · {locale === "ar" ? s.serviceType.nameAr : locale === "de" ? s.serviceType.nameDe : s.serviceType.nameEn} · {t(`svs.${s.status}`)}</li>)}</ul>
        )}
      </section>
    </div>
  );
}
