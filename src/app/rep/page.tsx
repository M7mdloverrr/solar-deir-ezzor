import Link from "next/link";
import { db } from "@/lib/db";
import { requireRepPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { money } from "@/lib/fmt";
import { STATUS_COLORS } from "@/lib/orderFlow";

export default async function RepHome(props: PageProps<"/rep">) {
  const u = await requireRepPage();
  const sp = await props.searchParams;
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const done = sp.done === "1";
  const orders = await db.order.findMany({
    where: { assignedRepId: u.id, status: done ? { in: ["delivered", "returned", "cancelled"] } : { notIn: ["delivered", "returned", "cancelled"] } },
    orderBy: { createdAt: done ? "desc" : "asc" }, take: 100, include: { collections: true },
  });
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><Link href="/rep" className={`btn-ghost !py-1 ${!done ? "!bg-accent !text-white" : ""}`}>{t("r.active")}</Link><Link href="/rep?done=1" className={`btn-ghost !py-1 ${done ? "!bg-accent !text-white" : ""}`}>{t("r.done")}</Link></div>
      {!orders.length && <p className="card p-4 text-muted">{t("r.noOrders")}</p>}
      {orders.map((o) => {
        const toCollect = o.paymentMethod === "cod" && o.paymentStatus !== "cod_collected";
        return (
          <Link key={o.id} href={`/rep/orders/${o.id}`} className="card block space-y-1 p-3">
            <div className="flex items-center justify-between gap-2"><b dir="ltr">{o.number}</b><span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></div>
            <p className="text-sm">{o.name} · {[o.governorate, o.city, o.district].filter(Boolean).join("، ")}</p>
            <p className="text-sm font-black">{toCollect ? <span className="text-amber-700">{t("r.toCollect")}: {money(o.total, currency, o.exchangeRate, locale)}</span> : <span className="text-ok">{t(o.paymentMethod === "cod" ? "ps.cod_collected" : o.paymentStatus === "approved" ? "r.prepaid" : "r.notApproved")}</span>}</p>
          </Link>
        );
      })}
    </div>
  );
}
