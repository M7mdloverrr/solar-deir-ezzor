import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";

export default async function Reports() {
  await requireStaffPage("reports");
  const t = await getT();
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.reports")}</h1>
      <p className="text-sm text-muted">{t("a.reportsHint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">{["products", "orders", "customers", "finance"].map((k) => <a key={k} href={`/api/admin/export/${k}`} className="card p-4 font-bold hover:border-accent">📤 {t(`a.export.${k}`)}</a>)}</div>
    </div>
  );
}
