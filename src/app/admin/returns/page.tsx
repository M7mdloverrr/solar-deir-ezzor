import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, formatMoney } from "@/lib/fmt";
import { ActionForm } from "@/components/admin/ActionForm";
import { ActionButton } from "@/components/admin/ActionButton";
import { createReturn, decideReturn } from "@/app/actions/admin/returns";

export default async function Returns() {
  await requireStaffPage("orders");
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const rows = await db.returnRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { order: { select: { id: true, number: true, name: true, exchangeRate: true } } } });
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.returns")}</h1>
      <section className="card p-4">
        <h2 className="mb-2 font-black">{t("a.return.new")}</h2>
        <ActionForm action={createReturn} submit={t("c.save")}>
          <label><span className="label">{t("o.number")}</span><input name="orderNumber" required dir="ltr" placeholder="SDZ-2026-00001" className="input" /></label>
          <label><span className="label">{t("a.return.refund")}</span><input name="refundAmount" type="number" step="any" min="0" defaultValue={0} className="input" /></label>
          <label className="flex items-center gap-2 self-end pb-2"><input type="checkbox" name="restock" defaultChecked /> {t("a.return.restock")}</label>
          <label className="sm:col-span-3"><span className="label">{t("a.return.reason")}</span><textarea name="reason" required rows={2} className="input" /></label>
        </ActionForm>
      </section>
      <div className="card overflow-x-auto"><table className="table text-sm"><tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link href={`/admin/orders/${r.order.id}`} className="font-bold text-accent" dir="ltr">{r.order.number}</Link><div className="text-xs text-muted">{fmtDate(r.createdAt, locale)}</div></td>
          <td>{r.order.name}<div className="text-xs text-muted">{r.reason}</div></td>
          <td>{formatMoney(r.refundAmount, "USD", r.order.exchangeRate, locale)}{r.restocked && <div className="text-xs">📦 {t("a.return.restock")}</div>}</td>
          <td><span className="badge bg-soft">{t(`rs.${r.status}`)}</span></td>
          <td className="flex flex-wrap gap-1">
            {r.status === "requested" && <><ActionButton action={decideReturn.bind(null, r.id, "approve")} label={t("a.return.approve")} className="btn-primary !py-1" confirm={t("c.confirm")} /><ActionButton action={decideReturn.bind(null, r.id, "reject")} label={t("a.reject")} className="btn-ghost !py-1" /></>}
            {r.status === "approved" && r.refundAmount > 0 && <ActionButton action={decideReturn.bind(null, r.id, "refund")} label={t("a.return.markRefunded")} className="btn-ghost !py-1" confirm={t("c.confirm")} />}
          </td>
        </tr>
      ))}</tbody></table></div>
    </div>
  );
}
