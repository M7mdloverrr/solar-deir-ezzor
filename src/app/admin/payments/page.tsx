import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money } from "@/lib/fmt";
import { publicUrl } from "@/lib/storage";
import { ActionButton } from "@/components/admin/ActionButton";
import { reviewReceipt } from "@/app/actions/admin/orders";

export default async function Payments() {
  await requireStaffPage("payments_review");
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const pending = await db.paymentReceipt.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, include: { order: true, account: true } });
  const recent = await db.paymentReceipt.findMany({ where: { status: { not: "pending" } }, orderBy: { reviewedAt: "desc" }, take: 20, include: { order: { select: { id: true, number: true } }, reviewedBy: { select: { name: true } } } });
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.payments")} ({pending.length})</h1>
      {!pending.length && <p className="card p-4 text-muted">{t("a.noReceipts")}</p>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pending.map((r) => (
          <div key={r.id} className="card space-y-2 p-3 text-sm">
            <a href={publicUrl(r.path)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(r.path)} alt="receipt" className="h-64 w-full rounded-lg border border-line bg-white object-contain" /></a>
            <p><Link className="font-bold text-accent" dir="ltr" href={`/admin/orders/${r.order.id}`}>{r.order.number}</Link> · {r.order.name}</p>
            <p className="text-lg font-black">{money(r.order.total, currency, r.order.exchangeRate, locale)} <span className="text-xs font-normal text-muted">({Math.round(r.order.totalSyp).toLocaleString()} SYP)</span></p>
            <p className="text-xs">{r.account?.holderName} · {r.account?.accountNumber} · {r.transferNumber ? `#${r.transferNumber}` : "—"} · {fmtDate(r.createdAt, locale)}</p>
            <div className="flex flex-wrap gap-2">
              <ActionButton action={reviewReceipt.bind(null, r.id, "approve")} label={`✓ ${t("a.approve")}`} className="btn-primary" confirm={t("a.approve") + "?"} />
              <ActionButton action={reviewReceipt.bind(null, r.id, "reject")} label={t("a.reject")} className="btn-ghost text-danger" prompt={t("a.reviewNote")} />
              <ActionButton action={reviewReceipt.bind(null, r.id, "reupload")} label={t("a.requestReupload")} prompt={t("a.reviewNote")} />
            </div>
          </div>
        ))}
      </div>
      <section className="card overflow-x-auto p-4">
        <table className="table"><tbody>{recent.map((r) => <tr key={r.id}><td><Link className="text-accent" dir="ltr" href={`/admin/orders/${r.order.id}`}>{r.order.number}</Link></td><td>{r.status}</td><td>{r.reviewedBy?.name}</td><td className="text-xs">{fmtDate(r.reviewedAt, locale)}</td></tr>)}</tbody></table>
      </section>
    </div>
  );
}
