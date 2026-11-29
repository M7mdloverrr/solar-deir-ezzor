import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { effectivePrice } from "@/lib/money";
import { ActionForm } from "@/components/admin/ActionForm";
import { QuoteItems } from "@/components/admin/QuoteItems";
import { createQuote } from "@/app/actions/admin/quotes";

export default async function NewQuote() {
  await requireStaffPage("orders");
  const t = await getT();
  const products = await db.product.findMany({ where: { active: true }, orderBy: { nameAr: "asc" } });
  const valid = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.quote.new")}</h1>
      <ActionForm action={createQuote} submit={t("c.save")} reset={false} className="card grid gap-3 p-4 sm:grid-cols-3">
        <label><span className="label">{t("c.name")} *</span><input name="name" required className="input" /></label>
        <label><span className="label">{t("c.phone")} *</span><input name="phone" required dir="ltr" className="input" /></label>
        <label><span className="label">{t("a.quote.validUntil")}</span><input type="date" name="validUntil" defaultValue={valid} className="input" /></label>
        <QuoteItems products={products.map((p) => ({ id: p.id, label: `${p.nameAr} – ${p.sku}`, price: effectivePrice(p) }))} />
        <label><span className="label">{t("co.shippingFee")} ($)</span><input type="number" step="any" min="0" name="shippingFee" defaultValue={0} className="input" /></label>
        <label><span className="label">{t("a.discount")} ($)</span><input type="number" step="any" min="0" name="discount" defaultValue={0} className="input" /></label>
        <label className="sm:col-span-3"><span className="label">{t("c.notes")}</span><textarea name="notes" rows={2} className="input" /></label>
      </ActionForm>
    </div>
  );
}
