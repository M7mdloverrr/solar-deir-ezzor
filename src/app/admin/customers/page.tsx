import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { money } from "@/lib/fmt";
import { getRate } from "@/lib/settings";
import { normalizePhone } from "@/lib/phone";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveCustomer } from "@/app/actions/admin/users";

export default async function Customers(props: PageProps<"/admin/customers">) {
  await requireStaffPage("customers");
  const sp = await props.searchParams;
  const [t, { locale, currency }, rate] = await Promise.all([getT(), getPrefs(), getRate()]);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const rows = await db.customer.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { phone: { contains: normalizePhone(q) || q } }] } : {},
    orderBy: { updatedAt: "desc" }, take: 200,
    include: { _count: { select: { orders: true } }, user: { select: { id: true, active: true } } },
  });
  const sums = await db.order.groupBy({ by: ["customerId"], where: { customerId: { in: rows.map((r) => r.id) }, status: { notIn: ["cancelled", "returned"] } }, _sum: { total: true } });
  const sum = new Map(sums.map((s) => [s.customerId, s._sum.total ?? 0]));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="h-title">{t("a.customers")} ({rows.length})</h1><a className="btn-ghost" href="/api/admin/export/customers">{t("a.export.customers")}</a></div>
      <details className="card p-4">
        <summary className="cursor-pointer font-black">+ {t("a.newCustomer")}</summary>
        <div className="mt-3">
          <ActionForm action={saveCustomer.bind(null, null)} submit={t("c.add")}>
            <label><span className="label">{t("c.name")} *</span><input name="name" required className="input" /></label>
            <label><span className="label">{t("c.phone")} *</span><input name="phone" required dir="ltr" inputMode="tel" className="input" /></label>
            <label><span className="label">{t("co.governorate")}</span><input name="governorate" className="input" /></label>
            <label><span className="label">{t("co.city")}</span><input name="city" className="input" /></label>
            <label className="sm:col-span-2"><span className="label">{t("co.address")}</span><input name="address" className="input" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="login" />{t("a.activateLogin")}</label>
          </ActionForm>
        </div>
      </details>
      <form className="card flex gap-2 p-3"><input name="q" defaultValue={q} placeholder={t("c.search")} className="input max-w-xs" /><button className="btn-primary">{t("c.search")}</button></form>
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr><th>{t("c.name")}</th><th>{t("c.phone")}</th><th>{t("a.ordersCount")}</th><th>{t("a.totalSpent")}</th><th>{t("a.hasLogin")}</th></tr></thead>
        <tbody>{rows.map((c) => (
          <tr key={c.id}><td><Link className="font-bold text-accent" href={`/admin/customers/${c.id}`}>{c.name}</Link><div className="text-xs text-muted">{[c.governorate, c.city].filter(Boolean).join(" · ")}</div></td><td dir="ltr">{c.phone}</td><td>{c._count.orders}</td><td>{money(sum.get(c.id) ?? 0, currency, rate, locale)}</td><td>{c.user ? (c.user.active ? "✓" : "⛔") : "—"}</td></tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
