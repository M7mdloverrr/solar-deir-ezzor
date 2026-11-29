import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { pickLocale } from "@/lib/fmt";

export default async function About() {
  const [t, { locale }, s, u] = await Promise.all([getT(), getPrefs(), getSettings(), getUser()]);
  const page = await db.page.findUnique({ where: { slug: "about" } });
  const show = page && (page.published || u?.role === "admin" || u?.role === "staff");
  return (
    <div className="container-x max-w-3xl py-5">
      <h1 className="h-title mb-3">{show ? pickLocale(page, "title", locale) : t("nav.about")}</h1>
      {show && !page.published && <p className="mb-3 rounded-xl bg-amber-100 p-2 text-sm font-bold text-amber-900">{t("page.draft")}</p>}
      <div className="card whitespace-pre-line p-5 leading-8">{show ? pickLocale(page, "body", locale) : pickLocale(s, "aboutShort", locale)}</div>
    </div>
  );
}
