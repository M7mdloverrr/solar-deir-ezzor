import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, formatMoney } from "@/lib/fmt";

export default async function Quotes() {
  await requireStaffPage("orders");
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const rows = await db.quote.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { convertedOrder: { select: { number: true } } } });
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="h-title">{t("a.quotes")}</h1><Link href="/admin/quotes/new" className="btn-primary">+ {t("a.quote.new")}</Link></div>
      <div className="card overflow-x-auto"><table className="table"><tbody>{rows.map((q) => (
        <tr key={q.id}><td><Link href={`/admin/quotes/${q.id}`} className="font-bold text-accent" dir="ltr">{q.number}</Link><div className="text-xs text-muted">{fmtDate(q.createdAt, locale)}</div></td>
          <td>{q.name}<div className="text-xs" dir="ltr">{q.phone}</div></td><td>{formatMoney(q.total, "USD", q.exchangeRate, locale)}</td>
          <td><span className="badge bg-soft">{t(`qs.${q.status}`)}</span> {q.convertedOrder && <span className="text-xs" dir="ltr">{q.convertedOrder.number}</span>}</td></tr>
      ))}</tbody></table></div>
    </div>
  );
}
