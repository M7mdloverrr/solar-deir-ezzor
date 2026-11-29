import { requireStaffPage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, formatMoney } from "@/lib/fmt";
import { getRate } from "@/lib/settings";
import { financeSummary, monthRange } from "@/lib/finance";
import { ActionForm } from "@/components/admin/ActionForm";
import { addExpense, setExchangeRate } from "@/app/actions/admin/finance";

const day = (d: Date) => d.toISOString().slice(0, 10);

export default async function Finance(props: PageProps<"/admin/finance">) {
  await requireStaffPage("finance");
  const sp = await props.searchParams;
  const [t, { locale }, rate] = await Promise.all([getT(), getPrefs(), getRate()]);
  const { from, to } = monthRange(sp);
  const f = await financeSummary(from, to, rate);
  const rates = await db.exchangeRate.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
  const usd = (n: number) => formatMoney(n, "USD", rate, locale);
  const cards: [string, number, string?][] = [["a.revenue", f.revenue], ["a.cost", f.cost], ["a.expenses", f.expenseUsd], ["a.refunds", f.refund], ["a.profit", f.profit, f.profit >= 0 ? "text-green-600" : "text-red-600"]];
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.finance")}</h1>
      <form className="card flex flex-wrap items-end gap-2 p-3">
        <label><span className="label">{t("a.from")}</span><input type="date" name="from" defaultValue={day(from)} className="input" /></label>
        <label><span className="label">{t("a.to")}</span><input type="date" name="to" defaultValue={day(to)} className="input" /></label>
        <button className="btn-primary">{t("a.filter")}</button>
        <a className="btn-ghost" href={`/api/admin/export/finance?from=${day(from)}&to=${day(to)}`}>{t("a.export.finance")}</a>
      </form>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{cards.map(([k, v, c]) => <div key={k} className="card p-3"><div className="text-xs text-muted">{t(k)}</div><div className={`text-lg font-black ${c ?? ""}`}>{usd(v)}</div></div>)}</div>
      <p className="text-xs text-muted">{t("a.financeHint")} · {t("a.paidOrders")}: {f.orders.length}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3 p-4">
          <h2 className="font-black">{t("a.addExpense")}</h2>
          <ActionForm action={addExpense} submit={t("c.save")}>
            <label><span className="label">{t("a.expenseCat")}</span><input name="category" required list="exp-cats" className="input" /></label>
            <datalist id="exp-cats">{["إيجار", "رواتب", "نقل", "كهرباء", "تسويق", "أخرى"].map((c) => <option key={c} value={c} />)}</datalist>
            <label><span className="label">{t("a.amount")}</span><input name="amount" type="number" step="any" min="0" required className="input" /></label>
            <label><span className="label">{t("c.currency")}</span><select name="currency" className="input"><option>USD</option><option>SYP</option></select></label>
            <label><span className="label">{t("c.date")}</span><input name="date" type="date" defaultValue={day(new Date())} className="input" /></label>
            <label className="sm:col-span-2"><span className="label">{t("c.notes")}</span><input name="note" className="input" /></label>
          </ActionForm>
          <table className="table text-sm"><tbody>{f.expenses.map((e) => <tr key={e.id}><td>{fmtDate(e.date, locale, false)}</td><td>{e.category}</td><td dir="ltr">{formatMoney(e.amount, e.currency as "USD" | "SYP", 1, locale)}</td><td className="text-xs text-muted">{e.note}</td></tr>)}</tbody></table>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="font-black">{t("a.rates")}</h2>
          <p className="text-2xl font-black" dir="ltr">1 USD = {rate.toLocaleString("en")} SYP</p>
          <ActionForm action={setExchangeRate} submit={t("a.newRate")}>
            <label><span className="label">{t("a.rate")}</span><input name="rate" type="number" step="any" min="1" required className="input" /></label>
            <label><span className="label">{t("c.notes")}</span><input name="note" className="input" /></label>
          </ActionForm>
          <table className="table text-sm"><tbody>{rates.map((r) => <tr key={r.id}><td>{fmtDate(r.createdAt, locale)}</td><td dir="ltr">{r.sypPerUsd.toLocaleString("en")}</td><td className="text-xs text-muted">{r.note}</td></tr>)}</tbody></table>
        </section>
      </div>
    </div>
  );
}
