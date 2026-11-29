import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { pickLocale } from "@/lib/fmt";

export default async function ContentPage({ slug }: { slug: string }) {
  const [{ locale }, t, page, user] = await Promise.all([getPrefs(), getT(), db.page.findUnique({ where: { slug } }), getUser()]);
  const staff = user && (user.role === "admin" || user.role === "staff");
  if (!page || (!page.published && !staff)) notFound();
  return (
    <article className="container-x max-w-3xl py-6">
      {!page.published && <div className="mb-3 rounded-xl bg-gold/20 p-3 text-sm font-bold">{t("page.draft")}</div>}
      <h1 className="h-title mb-4">{pickLocale(page, "title", locale)}</h1>
      <div className="card prose-c p-5" dir="auto">{pickLocale(page, "body", locale)}</div>
    </article>
  );
}
