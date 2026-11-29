import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money } from "@/lib/fmt";
import { ORDER_STATUSES, STATUS_COLORS } from "@/lib/orderFlow";
import { normalizePhone } from "@/lib/phone";

export default async function Orders(props: PageProps<"/admin/orders">) {
  await requireStaffPage("orders");
  const sp = await props.searchParams;
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : sp.open ? { status: { notIn: ["delivered", "cancelled", "returned"] } } : {}),
    ...(q ? { OR: [{ number: { contains: q.toUpperCase() } }, { name: { contains: q } }, { phone: { contains: normalizePhone(q) || q } }] } : {}),
  };
  const [rows, total, reps] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { assignedRep: { select: { name: true } } } }),
    db.order.count({ where }),
    db.user.count({ where: { role: "rep" } }),
  ]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h-title">{t("a.orders")} ({total})</h1>
        <a href="/api/admin/export/orders" className="btn-ghost">{t("a.export.orders")}</a>
      </div>
      <form className="card flex flex-wrap gap-2 p-3">
        <input name="q" defaultValue={q} placeholder={t("c.search")} className="input max-w-xs" />
        <select name="status" defaultValue={status} className="input max-w-xs"><option value="">{t("c.all")}</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}</select>
        <button className="btn-primary">{t("c.filter")}</button>
      </form>
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr><th>{t("o.number")}</th><th>{t("a.customer")}</th><th>{t("c.status")}</th><th>{t("o.payStatus")}</th><th>{t("c.total")}</th>{reps > 0 && <th>{t("a.rep")}</th>}</tr></thead>
        <tbody>{rows.map((o) => (
          <tr key={o.id}>
            <td><Link className="font-bold text-accent" dir="ltr" href={`/admin/orders/${o.id}`}>{o.number}</Link><div className="text-xs text-muted">{fmtDate(o.createdAt, locale)}</div></td>
            <td>{o.name}<div className="text-xs text-muted" dir="ltr">{o.phone}</div></td>
            <td><span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></td>
            <td className="text-xs">{t(`co.${o.paymentMethod}`)} · {t(`ps.${o.paymentStatus}`)}</td>
            <td className="whitespace-nowrap font-bold">{money(o.total, currency, o.exchangeRate, locale)}</td>
            {reps > 0 && <td className="text-xs">{o.assignedRep?.name ?? t("a.unassigned")}</td>}
          </tr>
        ))}</tbody>
      </table></div>
      <div className="flex gap-2">{page > 1 && <Link className="btn-ghost" href={`?q=${q}&status=${status}&page=${page - 1}`}>{t("c.prev")}</Link>}{page * 50 < total && <Link className="btn-ghost" href={`?q=${q}&status=${status}&page=${page + 1}`}>{t("c.next")}</Link>}</div>
    </div>
  );
}
