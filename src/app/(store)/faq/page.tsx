import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { pickLocale } from "@/lib/fmt";

export default async function FaqPage() {
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const faqs = await db.faq.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  return (
    <div className="container-x max-w-3xl py-5">
      <h1 className="h-title mb-4">{t("nav.faq")}</h1>
      <div className="space-y-2">
        {faqs.map((f) => (
          <details key={f.id} className="card group p-4">
            <summary className="cursor-pointer list-none font-bold">❓ {pickLocale(f, "q", locale)}</summary>
            <p className="mt-2 whitespace-pre-line text-sm text-muted">{pickLocale(f, "a", locale)}</p>
          </details>
        ))}
        {!faqs.length && <p className="text-muted">{t("c.empty")}</p>}
      </div>
    </div>
  );
}
