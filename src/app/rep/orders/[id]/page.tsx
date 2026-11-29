import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRepPage } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, money, pickLocale } from "@/lib/fmt";
import { nextStatusesFor, STATUS_COLORS } from "@/lib/orderFlow";
import { publicUrl } from "@/lib/storage";
import { waLink } from "@/lib/phone";
import { ActionForm } from "@/components/admin/ActionForm";
import { repAddNote, repCollectCash, repSetStatus, repUploadProof } from "@/app/actions/rep";

export default async function RepOrder(props: PageProps<"/rep/orders/[id]">) {
  const u = await requireRepPage();
  const { id } = await props.params;
  const [t, { locale, currency }] = await Promise.all([getT(), getPrefs()]);
  const o = await db.order.findFirst({ where: { id, assignedRepId: u.id }, include: { items: true, collections: { orderBy: { createdAt: "asc" } }, attachments: true, receipts: { where: { status: { in: ["pending", "approved"] } }, orderBy: { createdAt: "desc" }, take: 1 }, events: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } } } });
  if (!o) notFound();
  const m = (v: number) => money(v, currency, o.exchangeRate, locale);
  const next = nextStatusesFor(o, "rep");
  const paidUsd = o.collections.reduce((a, c) => a + (c.currency === "SYP" ? c.amount / o.exchangeRate : c.amount), 0);
  const due = o.paymentMethod === "cod" ? Math.max(0, o.total - paidUsd) : 0;
  const addr = [o.governorate, o.city, o.district, o.address].filter(Boolean).join("، ");
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="h-title" dir="ltr">{o.number}</h1><span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></div>
      <section className="card space-y-2 p-3">
        <p className="text-lg font-black">{o.name}</p>
        <p dir="ltr" className="text-start">+{o.phone}</p>
        <div className="grid grid-cols-2 gap-2"><a className="btn-primary" href={`tel:+${o.phone}`}>📞 {t("c.call")}</a><a className="btn-wa" target="_blank" rel="noopener" href={waLink(o.phone, o.number)}>{t("c.whatsapp")}</a></div>
        <p>{t(`co.${o.deliveryMethod}`)} — {addr}</p>
        {o.deliveryNotes && <p className="rounded-lg bg-soft p-2 text-sm">{o.deliveryNotes}</p>}
        {addr && <a className="btn-ghost w-full" target="_blank" rel="noopener" href={`https://maps.google.com/?q=${encodeURIComponent(addr)}`}>🗺️ {t("r.navigate")}</a>}
      </section>
      <section className={`card p-3 ${due > 0 ? "border-2 border-gold" : ""}`}>
        <p className="text-sm">{t(`co.${o.paymentMethod}`)} · {t(`ps.${o.paymentStatus}`)}</p>
        {o.paymentMethod === "cod" ? <p className="text-2xl font-black">{t("r.cashHint")}: {m(due)} <span className="block text-sm font-bold text-muted">{Math.round(due * o.exchangeRate).toLocaleString("en")} SYP</span></p> : <p className={`text-lg font-black ${o.paymentStatus === "approved" ? "text-ok" : "text-danger"}`}>{o.paymentStatus === "approved" ? t("r.prepaid") : t("r.notApproved")}</p>}
        {o.receipts[0] && hasPerm(u, "rep_view_receipts") && <a href={publicUrl(o.receipts[0].path)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(o.receipts[0].path)} alt="receipt" className="mt-2 max-h-48 rounded border border-line" /></a>}
        {o.paymentMethod === "cod" && due > 0 && hasPerm(u, "rep_collect_cash") && (
          <div className="mt-3"><ActionForm action={repCollectCash.bind(null, o.id)} submit={t("r.recordCash")} className="grid grid-cols-2 gap-2">
            <input name="amount" type="number" step="any" min="0" required placeholder={t("r.collectedAmount")} className="input" dir="ltr" />
            <select name="currency" className="input"><option value="USD">USD</option><option value="SYP">SYP</option></select>
          </ActionForm></div>
        )}
        {o.collections.map((c) => <p key={c.id} className="text-xs text-muted">💵 {c.amount.toLocaleString("en")} {c.currency} · {fmtDate(c.createdAt, locale)}</p>)}
      </section>
      <section className="card p-3">
        <ul className="text-sm">{o.items.map((i) => <li key={i.id} className="flex justify-between gap-2 border-b border-line py-1"><span>{pickLocale(i, "name", locale)} × {i.quantity}</span><span>{m(i.lineTotal)}</span></li>)}</ul>
        <p className="mt-1 text-end font-black">{t("c.total")}: {m(o.total)}</p>
      </section>
      {next.length > 0 && (
        <section className="card space-y-2 p-3">
          <h2 className="font-black">{t("a.changeStatus")}</h2>
          {next.map((s) => <ActionForm key={s} action={repSetStatus.bind(null, o.id, s)} submit={`→ ${t(`st.${s}`)}`} className="flex flex-wrap items-center gap-2">{s === "delivery_failed" ? <input name="note" required placeholder={t("c.notes")} className="input flex-1" /> : null}</ActionForm>)}
        </section>
      )}
      <section className="card space-y-2 p-3">
        <h2 className="font-black">{t("r.proof")}</h2>
        <div className="flex flex-wrap gap-2">{o.attachments.map((a) => <a key={a.id} href={publicUrl(a.path)} target="_blank" rel="noopener">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={publicUrl(a.path)} alt="proof" className="h-20 w-20 rounded border border-line object-cover" /></a>)}</div>
        <ActionForm action={repUploadProof.bind(null, o.id)} submit={t("r.uploadProof")} className="flex flex-wrap items-center gap-2"><input type="file" name="photos" accept="image/*" capture="environment" multiple required className="input flex-1" /></ActionForm>
      </section>
      <section className="card space-y-2 p-3">
        <h2 className="font-black">{t("o.history")}</h2>
        <ol className="space-y-1 text-sm">{o.events.map((e) => <li key={e.id}><b>{t(`ev.${e.type}`)}</b>{e.toStatus ? ` → ${t(`st.${e.toStatus}`)}` : ""} {e.note && `· ${e.note}`} <span className="text-xs text-muted">{e.user?.name} {fmtDate(e.createdAt, locale)}</span></li>)}</ol>
        <ActionForm action={repAddNote.bind(null, o.id)} submit={t("a.addNote")} className="flex flex-wrap items-center gap-2"><input name="note" required className="input flex-1" /></ActionForm>
      </section>
    </div>
  );
}
