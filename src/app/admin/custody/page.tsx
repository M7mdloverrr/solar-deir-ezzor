import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate } from "@/lib/fmt";
import { custodyByRep } from "@/lib/custody";
import { ActionForm } from "@/components/admin/ActionForm";
import { recordHandover } from "@/app/actions/admin/finance";

export default async function Custody() {
  await requireStaffPage("finance");
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const rows = await custodyByRep();
  const recent = await db.cashHandover.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { rep: { select: { name: true } }, receivedBy: { select: { name: true } } } });
  const n = (v: number) => v.toLocaleString("en", { maximumFractionDigits: 2 });
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.custodyPerRep")}</h1>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((r) => (
          <section key={r.repId} className="card space-y-2 p-4">
            <h2 className="font-black">{r.name}</h2>
            <table className="table text-sm"><thead><tr><th /><th>USD</th><th>SYP</th></tr></thead><tbody>
              <tr><td>{t("a.collected")}</td><td dir="ltr">{n(r.collected.USD)}</td><td dir="ltr">{n(r.collected.SYP)}</td></tr>
              <tr><td>{t("a.handedOver")}</td><td dir="ltr">{n(r.handed.USD)}</td><td dir="ltr">{n(r.handed.SYP)}</td></tr>
              <tr className="font-black"><td>{t("a.balance")}</td><td dir="ltr">{n(r.balance.USD)}</td><td dir="ltr">{n(r.balance.SYP)}</td></tr>
            </tbody></table>
            <ActionForm action={recordHandover.bind(null, r.repId)} submit={t("a.recordHandover")} className="grid grid-cols-3 gap-2">
              <input name="amount" type="number" step="any" min="0" required placeholder={t("a.amount")} className="input" dir="ltr" />
              <select name="currency" className="input"><option>USD</option><option>SYP</option></select>
              <input name="note" placeholder={t("c.notes")} className="input" />
            </ActionForm>
          </section>
        ))}
      </div>
      <section className="card overflow-x-auto p-4"><table className="table text-sm"><tbody>{recent.map((h) => <tr key={h.id}><td>{h.rep.name}</td><td dir="ltr">{n(h.amount)} {h.currency}</td><td>{h.receivedBy?.name}</td><td>{h.note}</td><td className="text-xs">{fmtDate(h.createdAt, locale)}</td></tr>)}</tbody></table></section>
    </div>
  );
}
