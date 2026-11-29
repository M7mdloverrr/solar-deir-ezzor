import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, formatMoney, pickLocale } from "@/lib/fmt";
import { waLink } from "@/lib/phone";
import { ActionForm } from "@/components/admin/ActionForm";
import { ActionButton } from "@/components/admin/ActionButton";
import { convertQuote, setQuoteStatus } from "@/app/actions/admin/quotes";

export default async function QuoteDetail(props: PageProps<"/admin/quotes/[id]">) {
  await requireStaffPage("orders");
  const { id } = await props.params;
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const q = await db.quote.findUnique({ where: { id }, include: { convertedOrder: { select: { id: true, number: true } } } });
  if (!q) notFound();
  const zones = await db.shippingZone.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const items = JSON.parse(q.items) as { productId: string; sku: string; nameAr: string; nameEn: string; nameDe: string; unitPrice: number; quantity: number }[];
  const m = (n: number) => formatMoney(n, "USD", q.exchangeRate, locale);
  const waText = `${t("a.quote.waText", { number: q.number })}\n${items.map((i) => `• ${pickLocale(i, "name", locale)} × ${i.quantity} = ${m(i.unitPrice * i.quantity)}`).join("\n")}\n${t("c.total")}: ${m(q.total)}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h-title" dir="ltr">{q.number}</h1>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost" target="_blank" rel="noopener" href={`/api/quote/${q.number}?lang=${locale}`}>{t("a.quote.pdf")}</a>
          <a className="btn-wa" target="_blank" rel="noopener" href={waLink(q.phone, waText)}>{t("c.whatsapp")}</a>
        </div>
      </div>
      <section className="card space-y-2 p-4 text-sm">
        <p><b>{q.name}</b> · <span dir="ltr">{q.phone}</span> · <span className="badge bg-soft">{t(`qs.${q.status}`)}</span></p>
        <p className="text-muted">{fmtDate(q.createdAt, locale)}{q.validUntil && ` · ${t("a.quote.validUntil")}: ${fmtDate(q.validUntil, locale, false)}`}</p>
        <table className="table"><tbody>{items.map((i) => <tr key={i.productId}><td>{pickLocale(i, "name", locale)} <span className="text-xs text-muted" dir="ltr">{i.sku}</span></td><td>× {i.quantity}</td><td>{m(i.unitPrice)}</td><td>{m(i.unitPrice * i.quantity)}</td></tr>)}</tbody></table>
        <p>{t("co.shippingFee")}: {m(q.shippingFee)} · {t("a.discount")}: {m(q.discount)} · <b>{t("c.total")}: {m(q.total)}</b></p>
        {q.notes && <p className="whitespace-pre-wrap rounded bg-soft p-2">{q.notes}</p>}
        {!q.convertedOrderId && <div className="flex gap-2">{(["sent", "accepted", "expired"] as const).map((s) => <ActionButton key={s} action={setQuoteStatus.bind(null, q.id, s)} label={t(`qs.${s}`)} />)}</div>}
      </section>
      {q.convertedOrder ? (
        <p className="card p-4 font-bold">{t("a.quote.converted", { number: q.convertedOrder.number })} → <Link className="text-accent" href={`/admin/orders/${q.convertedOrder.id}`}>{q.convertedOrder.number}</Link></p>
      ) : (
        <section className="card p-4">
          <h2 className="mb-2 font-black">{t("a.quote.convert")}</h2>
          <ActionForm action={convertQuote.bind(null, q.id)} submit={t("a.quote.convert")} reset={false}>
            <label><span className="label">{t("co.payment")}</span><select name="paymentMethod" className="input"><option value="cod">{t("co.cod")}</option><option value="sham_cash">{t("co.sham_cash")}</option></select></label>
            <label><span className="label">{t("co.delivery")}</span><select name="deliveryMethod" className="input"><option value="pickup">{t("co.pickup")}</option><option value="home_delivery">{t("co.home_delivery")}</option><option value="shipping">{t("co.shipping")}</option></select></label>
            <label><span className="label">{t("co.governorate")}</span><select name="zoneId" className="input"><option value="">—</option>{zones.map((z) => <option key={z.id} value={z.id}>{pickLocale(z, "governorate", locale)}</option>)}</select></label>
            <label><span className="label">{t("co.city")}</span><input name="city" className="input" /></label>
            <label><span className="label">{t("co.district")}</span><input name="district" className="input" /></label>
            <label><span className="label">{t("co.address")}</span><input name="address" className="input" /></label>
          </ActionForm>
          <p className="mt-2 text-xs text-muted">{t("a.quote.convertHint")}</p>
        </section>
      )}
    </div>
  );
}
