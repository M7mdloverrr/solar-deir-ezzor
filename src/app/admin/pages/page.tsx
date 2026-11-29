import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate, pickLocale } from "@/lib/fmt";

export default async function Pages() {
  await requireStaffPage("content");
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const rows = await db.page.findMany({ orderBy: { slug: "asc" } });
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.pages")}</h1>
      <div className="card divide-y divide-line">{rows.map((p) => (
        <Link key={p.id} href={`/admin/pages/${p.slug}`} className="flex items-center justify-between p-3 hover:bg-soft">
          <span className="font-bold">{pickLocale(p, "title", locale)} <span className="text-xs text-muted" dir="ltr">/{p.slug}</span></span>
          <span className="flex items-center gap-2 text-xs"><span className={`badge ${p.published ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{p.published ? t("a.published") : t("page.draft")}</span>{fmtDate(p.updatedAt, locale)}</span>
        </Link>
      ))}</div>
    </div>
  );
}
