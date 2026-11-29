import Link from "next/link";
import { getUser } from "@/lib/auth";
import { loadOrderForViewer } from "@/lib/orders";
import { getPrefs, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { fmtDate, money, pickLocale } from "@/lib/fmt";
import { publicUrl } from "@/lib/storage";
import { waLink } from "@/lib/phone";
import { STATUS_COLORS } from "@/lib/orderFlow";
import { CopyButton } from "@/components/CopyButton";
import { ReceiptUpload } from "@/components/ReceiptUpload";
import { ShareButton } from "@/components/ShareButton";

export default async function OrderPage(props: PageProps<"/order/[number]">) {
  const { number } = await props.params;
  const sp = await props.searchParams;
  const token = typeof sp.t === "string" ? sp.t : undefined;
  const [user, { locale, currency }, t, s] = await Promise.all([getUser(), getPrefs(), getT(), getSettings()]);
  const o = await loadOrderForViewer(decodeURIComponent(number), token, user?.customer?.id);
  if (!o)
    return (
      <div className="container-x py-16 text-center">
        <p className="text-lg font-bold">{t("o.notFound")}</p>
        <Link href="/track" className="btn-primary mt-4">{t("nav.trackOrder")}</Link>
      </div>
    );
  const m = (usd: number) => money(usd, currency, o.exchangeRate, locale);
  const canPay = o.paymentMethod === "sham_cash" && ["awaiting_payment", "reupload_requested", "rejected"].includes(o.paymentStatus) && !["cancelled", "returned"].includes(o.status);
  const acc = o.paymentAccount;
  const accAmount = acc?.currency === "SYP" ? `${Math.round(o.totalSyp).toLocaleString(locale === "ar" ? "ar-SY" : locale)} ل.س` : m(o.total);
  const invoiceUrl = `/api/invoice/${encodeURIComponent(o.number)}${token ? `?t=${token}` : ""}`;
  const invoiceReady = o.paymentMethod === "cod" || o.paymentStatus === "approved";
  const selfUrl = `/order/${encodeURIComponent(o.number)}?t=${o.accessToken}`;
  return (
    <div className="container-x space-y-4 py-5">
      {sp.new && (
        <div className="card border-ok/40 bg-ok/5 p-4">
          <p className="text-lg font-black text-ok">✅ {t("o.thanks")}</p>
          <p className="mt-1 text-sm">{t("o.saveLink")}</p>
          <p className="mt-1 text-sm">{t("o.trackCode")}: <b dir="ltr" className="font-mono">{o.accessToken.slice(0, 8)}</b></p>
          <div className="mt-2 flex flex-wrap gap-2"><ShareButton url={selfUrl} title={`${t("o.number")} ${o.number}`} /></div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h-title">{t("o.number")}: <span dir="ltr">{o.number}</span></h1>
        <span className="text-sm text-muted">{fmtDate(o.createdAt, locale)}</span>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <span>{t("o.orderStatus")}: <span className={`badge ${STATUS_COLORS[o.status] ?? ""}`}>{t(`st.${o.status}`)}</span></span>
        <span>{t("o.payStatus")}: <span className="badge bg-soft">{t(`ps.${o.paymentStatus}`)}</span></span>
        <span>{t("o.method")}: <b>{t(`co.${o.paymentMethod}`)}</b></span>
      </div>

      {canPay && acc && (
        <section className="card space-y-3 border-gold/50 p-4">
          <h2 className="font-black">💳 {t("o.payNow")}</h2>
          {o.paymentStatus === "reupload_requested" && <p className="rounded-xl bg-amber-100 p-2 text-sm font-bold text-amber-900">{t("o.reuploadRequested")}{o.receipts[0]?.reviewNote ? `: ${o.receipts[0].reviewNote}` : ""}</p>}
          {o.paymentStatus === "rejected" && <p className="rounded-xl bg-danger/10 p-2 text-sm font-bold text-danger">{t("o.rejected")}{o.receipts[0]?.reviewNote ? `: ${o.receipts[0].reviewNote}` : ""}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted">{t("o.accountHolder")}</dt><dd className="font-bold">{acc.holderName}</dd></div>
              <div><dt className="text-muted">{t("o.accountId")}</dt><dd className="flex items-center gap-2 font-bold" dir="ltr"><span className="text-lg">{acc.accountNumber}</span><CopyButton text={acc.accountNumber} /></dd></div>
              <div><dt className="text-muted">{t("o.amountToPay")}</dt><dd className="flex items-center gap-2 text-xl font-black text-accent">{accAmount}</dd></div>
              <div><dt className="text-muted">{t("o.number")}</dt><dd className="flex items-center gap-2 font-bold" dir="ltr">{o.number}<CopyButton text={o.number} /></dd></div>
              <p className="rounded-xl bg-soft p-2 text-xs">{t("o.transferRef")}</p>
              {pickLocale(acc, "instructions", locale) && <p className="whitespace-pre-line text-xs text-muted">{pickLocale(acc, "instructions", locale)}</p>}
              {acc.qrImage && (
                <div><dt className="text-muted">{t("o.qr")}</dt>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={publicUrl(acc.qrImage)} alt={t("o.qr")} className="mt-1 h-44 w-44 rounded-xl border border-line bg-white object-contain p-1" />
                </div>
              )}
            </dl>
            <ReceiptUpload number={o.number} token={token} />
          </div>
        </section>
      )}
      {o.paymentStatus === "awaiting_review" && <p className="card p-3 text-sm font-bold text-accent">⏳ {t("o.receiptUploaded")}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-4 lg:col-span-2">
          <h2 className="mb-2 font-black">{t("o.items")}</h2>
          <div className="overflow-x-auto"><table className="table">
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id}><td>{pickLocale(i, "name", locale)}<div className="text-xs text-muted" dir="ltr">{i.sku}{i.preorder ? ` · ${t("p.av.preorder")}` : ""}</div></td><td className="whitespace-nowrap">× {i.quantity}</td><td className="whitespace-nowrap font-bold">{m(i.lineTotal)}</td></tr>
              ))}
            </tbody>
          </table></div>
          <div className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between"><span>{t("c.subtotal")}</span><span>{m(o.subtotal)}</span></div>
            <div className="flex justify-between"><span>{t("co.shippingFee")}</span><span>{o.shippingFee ? m(o.shippingFee) : t("co.free")}</span></div>
            <div className="flex justify-between text-lg font-black"><span>{t("c.total")}</span><span>{m(o.total)}</span></div>
            <div className="text-xs text-muted">{t("o.rate")}: 1 USD = {o.exchangeRate.toLocaleString()} SYP · {Math.round(o.totalSyp).toLocaleString()} SYP</div>
          </div>
        </section>
        <section className="card space-y-2 p-4 text-sm">
          <h2 className="font-black">{t("co.delivery")}</h2>
          <p><b>{t(`co.${o.deliveryMethod}`)}</b></p>
          <p>{o.name} · <span dir="ltr">{o.phone}</span></p>
          {o.deliveryMethod === "pickup" ? <p>📍 {pickLocale(s, "pickupAddress", locale)}</p> : <p>{[o.governorate, o.city, o.district, o.address].filter(Boolean).join("، ")}</p>}
          {o.deliveryNotes && <p className="text-muted">{o.deliveryNotes}</p>}
          <div className="flex flex-wrap gap-2 pt-2">
            {invoiceReady ? (
              <a href={invoiceUrl} className="btn-primary" target="_blank" rel="noopener">📄 {t("o.invoice")}</a>
            ) : (
              <span className="text-xs text-muted">{t("o.invoicePending")}</span>
            )}
            <a className="btn-wa" target="_blank" rel="noopener" href={waLink(s.whatsapp, t("o.waMsg", { number: o.number, total: m(o.total) }))}>{t("o.waConfirm")}</a>
          </div>
        </section>
      </div>
      <section className="card p-4">
        <h2 className="mb-2 font-black">{t("o.history")}</h2>
        <ol className="space-y-2 border-s-2 border-line ps-4 text-sm">
          {o.events.map((e) => (
            <li key={e.id}><span className="font-bold">{t(`ev.${e.type}`)}</span>{e.toStatus ? ` → ${t(`st.${e.toStatus}`)}` : ""} <span className="text-xs text-muted">{fmtDate(e.createdAt, locale)}</span></li>
          ))}
        </ol>
      </section>
    </div>
  );
}
