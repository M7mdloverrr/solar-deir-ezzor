import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money, pickLocale } from "@/lib/fmt";
import { nextStatusesFor, STATUS_COLORS } from "@/lib/orderFlow";
import { publicUrl } from "@/lib/storage";
import { waLink } from "@/lib/phone";
import { ActionButton } from "@/components/admin/ActionButton";
import { addOrderNote, assignRep, changeOrderStatus, issueInvoice, reviewReceipt } from "@/app/actions/admin/orders";
import { RepSelect } from "@/components/admin/RepSelect";

export default async function OrderDetail(props: PageProps<"/admin/orders/[id]">) {
  const u = await requireStaffPage("orders");
  const { id } = await props.params;
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const o = await db.order.findUnique({
    where: { id },
    include: { items: true, events: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } }, receipts: { orderBy: { createdAt: "desc" }, include: { reviewedBy: { select: { name: true } } } }, invoice: true, assignedRep: true, paymentApprovedBy: { select: { name: true } }, collections: true, attachments: true, customer: true },
  });
  if (!o) notFound();
  const reps = await db.user.findMany({ where: { role: "rep", active: true }, select: { id: true, name: true } });
  const m = (v: number) => money(v, currency, o.exchangeRate, locale);
  const canReview = hasPerm(u, "payments_review");
  const next = nextStatusesFor(o, "staff");
  const cost = o.items.reduce((a, i) => a + i.purchasePrice * i.quantity, 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h-title" dir="ltr">{o.number}</h1>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost" target="_blank" rel="noopener" href={`/api/invoice/${o.number}`}>📄 {t("o.invoice")}{o.invoice ? ` ${o.invoice.number}` : ""}</a>
          {!o.invoice && <ActionButton action={issueInvoice.bind(null, o.id)} label={t("a.createInvoice")} />}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span>
        <span className="badge bg-soft">{t(`co.${o.paymentMethod}`)} · {t(`ps.${o.paymentStatus}`)}</span>
        {o.paymentApprovedAt && <span className="badge bg-ok/10 text-ok">{t("a.approvedBy")}: {o.paymentApprovedBy?.name} · {fmtDate(o.paymentApprovedAt, locale)}</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card space-y-3 p-4 lg:col-span-2">
          <h2 className="font-black">{t("a.changeStatus")}</h2>
          <div className="flex flex-wrap gap-2">
            {next.map((s) => <ActionButton key={s} action={changeOrderStatus.bind(null, o.id, s)} label={`→ ${t(`st.${s}`)}`} className={s === "cancelled" ? "btn-ghost text-danger" : "btn-primary"} confirm={s === "cancelled" ? t("c.confirmDelete") : undefined} />)}
            {!next.length && <span className="text-sm text-muted">—</span>}
          </div>
          {o.paymentMethod === "sham_cash" && o.paymentStatus !== "approved" && <p className="text-xs font-bold text-amber-700">{t("a.paymentNotApproved")}</p>}
          <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-bold">{t("a.assignRep")}:</span><RepSelect reps={reps} value={o.assignedRepId ?? ""} action={assignRep.bind(null, o.id)} /></div>
          <div className="overflow-x-auto"><table className="table"><tbody>
            {o.items.map((i) => <tr key={i.id}><td>{pickLocale(i, "name", locale)}<div className="text-xs text-muted" dir="ltr">{i.sku}{i.preorder ? " · preorder" : ""}</div></td><td>× {i.quantity}</td><td>{m(i.unitPrice)}</td><td className="font-bold">{m(i.lineTotal)}</td></tr>)}
          </tbody></table></div>
          <div className="text-sm"><div>{t("c.subtotal")}: {m(o.subtotal)} · {t("co.shippingFee")}: {m(o.shippingFee)}</div><div className="text-lg font-black">{t("c.total")}: {m(o.total)} <span className="text-xs font-normal text-muted">({Math.round(o.totalSyp).toLocaleString()} SYP @ {o.exchangeRate})</span></div>{hasPerm(u, "finance") && <div className="text-xs text-muted">{t("a.cost")}: {m(cost)} · {t("a.profit")}: {m(o.subtotal - cost)}</div>}</div>
        </section>
        <section className="card space-y-2 p-4 text-sm">
          <h2 className="font-black">{t("a.customer")}</h2>
          <p className="font-bold">{o.name}</p>
          <p dir="ltr">{o.phone}</p>
          <div className="flex gap-2"><a className="btn-ghost !py-1" href={`tel:+${o.phone}`}>📞 {t("c.call")}</a><a className="btn-wa !py-1" target="_blank" rel="noopener" href={waLink(o.phone, `${o.number}`)}>{t("c.whatsapp")}</a></div>
          <p>{t(`co.${o.deliveryMethod}`)}</p>
          <p>{[o.governorate, o.city, o.district, o.address].filter(Boolean).join("، ")}</p>
          {o.deliveryNotes && <p className="text-muted">{o.deliveryNotes}</p>}
          <Link href={`/admin/customers/${o.customerId}`} className="text-accent">{t("c.details")} →</Link>
        </section>
      </div>
      {o.paymentMethod === "sham_cash" && (
        <section className="card p-4">
          <h2 className="mb-2 font-black">{t("o.receipts")}</h2>
          {!o.receipts.length && <p className="text-sm text-muted">{t("a.noReceipts")}</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {o.receipts.map((r) => (
              <div key={r.id} className="rounded-xl border border-line p-3 text-sm">
                <a href={publicUrl(r.path)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(r.path)} alt="receipt" className="max-h-72 rounded-lg border border-line object-contain" /></a>
                <p className="mt-1">{fmtDate(r.createdAt, locale)} · {r.transferNumber ? `#${r.transferNumber}` : "—"} · <b>{r.status}</b></p>
                {r.reviewedBy && <p className="text-xs text-muted">{r.reviewedBy.name} · {fmtDate(r.reviewedAt, locale)} {r.reviewNote}</p>}
                {canReview && r.status === "pending" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <ActionButton action={reviewReceipt.bind(null, r.id, "approve")} label={`✓ ${t("a.approve")}`} className="btn-primary" confirm={`${t("a.approve")} ${m(o.total)}?`} />
                    <ActionButton action={(n) => reviewReceipt(r.id, "reject", n)} label={t("a.reject")} className="btn-ghost text-danger" prompt={t("a.reviewNote")} />
                    <ActionButton action={(n) => reviewReceipt(r.id, "reupload", n)} label={t("a.requestReupload")} prompt={t("a.reviewNote")} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      {(o.collections.length > 0 || o.attachments.length > 0) && (
        <section className="card p-4 text-sm">
          {o.collections.map((c) => <p key={c.id}>💵 {t("a.collected")}: {money(c.amount, "USD", o.exchangeRate, locale)} · {fmtDate(c.createdAt, locale)}</p>)}
          <div className="mt-2 flex flex-wrap gap-2">{o.attachments.map((a) => <a key={a.id} href={publicUrl(a.path)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(a.path)} alt="proof" className="h-24 w-24 rounded-lg border border-line object-cover" /></a>)}</div>
        </section>
      )}
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-black">{t("o.history")}</h2><ActionButton action={(n) => addOrderNote(o.id, n ?? "")} label={`+ ${t("a.addNote")}`} prompt={t("a.addNote")} /></div>
        <ol className="space-y-1 border-s-2 border-line ps-4 text-sm">{o.events.map((e) => <li key={e.id}><b>{t(`ev.${e.type}`)}</b>{e.toStatus ? ` → ${t(`st.${e.toStatus}`)}` : ""} {e.note && <span>· {e.note}</span>} <span className="text-xs text-muted">{e.user?.name ?? ""} {fmtDate(e.createdAt, locale)}</span></li>)}</ol>
      </section>
    </div>
  );
}
