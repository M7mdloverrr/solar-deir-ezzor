import Link from "next/link";
import { db } from "@/lib/db";
import { getPrefs, getT } from "@/i18n/server";
import { pickLocale } from "@/lib/fmt";
import { publicUrl } from "@/lib/storage";

export default async function CategoriesPage() {
  const [{ locale }, t] = await Promise.all([getPrefs(), getT()]);
  const cats = await db.category.findMany({
    where: { active: true, parentId: null },
    orderBy: { sortOrder: "asc" },
    include: { children: { where: { active: true }, orderBy: { sortOrder: "asc" } }, _count: { select: { products: true } } },
  });
  return (
    <div className="container-x py-5">
      <h1 className="h-title mb-4">{t("nav.categories")}</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cats.map((c) => (
          <div key={c.id} className="card overflow-hidden">
            <Link href={`/c/${c.slug}`} className="flex items-center gap-3 p-4 hover:bg-soft">
              {c.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={publicUrl(c.image)} alt="" className="h-14 w-14 rounded-xl object-cover" loading="lazy" />
              ) : (
                <span className="grid h-14 w-14 place-items-center rounded-xl bg-soft text-3xl">{c.icon}</span>
              )}
              <span className="text-lg font-black">{pickLocale(c, "name", locale)}</span>
            </Link>
            {c.children.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-line p-3">
                {c.children.map((s) => (
                  <Link key={s.id} href={`/c/${s.slug}`} className="rounded-full bg-soft px-3 py-1 text-xs font-bold hover:bg-accent hover:text-white">{pickLocale(s, "name", locale)}</Link>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
