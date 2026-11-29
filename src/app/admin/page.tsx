import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { getRate } from "@/lib/settings";
import { fmtDate, money } from "@/lib/fmt";
import { STATUS_COLORS } from "@/lib/orderFlow";

export default async function Dashboard(props: PageProps<"/admin">) {
  const sp = await props.searchParams;
  await requireStaffPage();
  const [t, { locale, currency }, rate] = await Promise.all([getT(), getPrefs(), getRate()]);
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const month = new Date(day.getFullYear(), day.getMonth(), 1);
  const valid = { status: { notIn: ["cancelled", "returned"] } };
  const [today, monthAgg, pending, low, open, svc, recent, top, coll, hand] = await Promise.all([
    db.order.count({ where: { createdAt: { gte: day } } }),
    db.order.aggregate({ where: { createdAt: { gte: month }, ...valid }, _sum: { total: true } }),
    db.paymentReceipt.count({ where: { status: "pending" } }),
    db.product.findMany({ where: { active: true, availability: "in_stock", stock: { lte: db.product.fields.lowStockThreshold } }, select: { id: true, nameAr: true, stock: true, sku: true }, take: 10 }),
    db.order.count({ where: { status: { notIn: ["delivered", "cancelled", "returned"] } } }),
    db.serviceRequest.count({ where: { status: "new" } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, number: true, name: true, status: true, total: true, exchangeRate: true, createdAt: true } }),
    db.orderItem.groupBy({ by: ["sku", "nameAr"], where: { order: valid }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 5 }),
    db.cashCollection.aggregate({ _sum: { amount: true } }),
    db.cashHandover.aggregate({ _sum: { amount: true } }),
  ]);
  const m = (v: number) => money(v, currency, rate, locale);
  const cards: [string, string | number, string][] = [
    [t("a.todayOrders"), today, "/admin/orders"],
    [t("a.monthRevenue"), m(monthAgg._sum.total ?? 0), "/admin/finance"],
    [t("a.pendingReceipts"), pending, "/admin/payments"],
    [t("a.openOrders"), open, "/admin/orders?open=1"],
    [t("a.lowStock"), low.length, "/admin/products?low=1"],
    [t("a.newServices"), svc, "/admin/services"],
    [t("a.custodyTotal"), m((coll._sum.amount ?? 0) - (hand._sum.amount ?? 0)), "/admin/custody"],
  ];
  return (
    <div className="space-y-4">
      {sp.denied && <p className="rounded-xl bg-danger/10 p-2 font-bold text-danger">{t("c.forbidden")}</p>}
      <h1 className="h-title">{t("a.dashboard")}</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([k, v, h]) => <Link key={k} href={h} className="card p-3"><div className="text-xs text-muted">{k}</div><div className="text-xl font-black">{v}</div></Link>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-2 font-black">{t("a.recentOrders")}</h2>
          <table className="table"><tbody>{recent.map((o) => (
            <tr key={o.id}><td><Link className="font-bold text-accent" dir="ltr" href={`/admin/orders/${o.id}`}>{o.number}</Link><div className="text-xs text-muted">{fmtDate(o.createdAt, locale)}</div></td><td>{o.name}</td><td><span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></td><td>{money(o.total, currency, o.exchangeRate, locale)}</td></tr>
          ))}</tbody></table>
        </section>
        <section className="card p-4">
          <h2 className="mb-2 font-black">{t("a.topProducts")}</h2>
          <table className="table"><tbody>{top.map((x) => <tr key={x.sku}><td>{x.nameAr}<div className="text-xs text-muted" dir="ltr">{x.sku}</div></td><td>× {x._sum.quantity}</td><td>{m(x._sum.lineTotal ?? 0)}</td></tr>)}</tbody></table>
          {!!low.length && (<><h2 className="mb-2 mt-4 font-black text-danger">{t("a.lowStock")}</h2><ul className="text-sm">{low.map((p) => <li key={p.id}><Link href={`/admin/products/${p.id}`} className="text-accent">{p.nameAr}</Link> — {p.stock}</li>)}</ul></>)}
        </section>
      </div>
    </div>
  );
}
