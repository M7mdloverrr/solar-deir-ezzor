import { db } from "@/lib/db";
import { requireRepPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate } from "@/lib/fmt";
import { custodyByRep } from "@/lib/custody";

export default async function RepCash() {
  const u = await requireRepPage();
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const [c] = await custodyByRep(u.id);
  const [cols, hands] = await Promise.all([
    db.cashCollection.findMany({ where: { repId: u.id }, orderBy: { createdAt: "desc" }, take: 50, include: { order: { select: { number: true } } } }),
    db.cashHandover.findMany({ where: { repId: u.id }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const n = (v: number) => v.toLocaleString("en", { maximumFractionDigits: 2 });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {(["collected", "handed", "balance"] as const).map((k) => (
          <div key={k} className={`card p-2 ${k === "balance" ? "border-2 border-gold" : ""}`}><div className="text-xs text-muted">{t(k === "collected" ? "a.collected" : k === "handed" ? "a.handedOver" : "a.balance")}</div><div className="font-black" dir="ltr">${n(c?.[k].USD ?? 0)}</div><div className="text-xs font-bold" dir="ltr">{n(c?.[k].SYP ?? 0)} SYP</div></div>
        ))}
      </div>
      <section className="card p-3"><h2 className="mb-1 font-black">{t("r.history")}</h2>
        <ul className="text-sm">
          {[...cols.map((x) => ({ d: x.createdAt, s: `+ ${n(x.amount)} ${x.currency} · ${x.order.number}` })), ...hands.map((x) => ({ d: x.createdAt, s: `− ${n(x.amount)} ${x.currency} · ${t("a.handedOver")}${x.note ? ` · ${x.note}` : ""}` }))].sort((a, b) => +b.d - +a.d).map((x, i) => <li key={i} className="border-b border-line py-1" dir="auto">{x.s} <span className="text-xs text-muted">{fmtDate(x.d, locale)}</span></li>)}
        </ul>
      </section>
    </div>
  );
}
