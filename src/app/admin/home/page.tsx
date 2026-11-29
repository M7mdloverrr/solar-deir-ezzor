import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveHomeSections } from "@/app/actions/admin/content";

const LABEL: Record<string, string> = { banners: "a.banners", categories: "home.categories", latest: "home.latest", discounted: "home.discounted", best: "home.best", services: "home.services", calculator: "home.calcCta", soon: "home.soon", brands: "home.brands", info: "home.info" };

export default async function HomeSections() {
  await requireStaffPage("content");
  const t = await getT();
  const rows = await db.homeSection.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.home")}</h1>
      <p className="text-sm text-muted">{t("a.homeHint")}</p>
      <ActionForm action={saveHomeSections} submit={t("c.save")} reset={false} className="card space-y-2 p-4">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-b border-line pb-2">
            <input type="number" name={`order_${r.key}`} defaultValue={r.sortOrder} className="input !w-20" aria-label="order" />
            <label className="flex flex-1 items-center gap-2 font-bold"><input type="checkbox" name={`on_${r.key}`} defaultChecked={r.enabled} /> {t(LABEL[r.key] ?? r.key)}</label>
          </div>
        ))}
      </ActionForm>
    </div>
  );
}
