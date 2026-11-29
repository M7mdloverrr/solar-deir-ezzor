import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { pickLocale } from "@/lib/fmt";
import { ServiceForm } from "@/components/ServiceForm";

export default async function Services(props: PageProps<"/services">) {
  const sp = await props.searchParams;
  const [t, { locale }, user] = await Promise.all([getT(), getPrefs(), getUser()]);
  const types = await db.serviceType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const initial = typeof sp.type === "string" ? types.find((x) => x.key === sp.type || x.id === sp.type)?.id : undefined;
  return (
    <div className="container-x grid gap-5 py-5 lg:grid-cols-2">
      <div>
        <h1 className="h-title">{t("svc.title")}</h1>
        <p className="mt-1 text-muted">{t("home.servicesSub")}</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {types.map((x) => (
            <li key={x.id} className="card p-3">
              <a href={`/services?type=${x.key}#form`} className="block">
                <div className="text-2xl">{x.icon ?? "🔧"}</div>
                <div className="font-bold">{pickLocale(x, "name", locale)}</div>
                <p className="text-xs text-muted">{pickLocale(x, "desc", locale)}</p>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div id="form">
        <ServiceForm key={initial} types={types.map((x) => ({ id: x.id, name: pickLocale(x, "name", locale) }))} initialType={initial} user={user ? { name: user.name, phone: user.phone ?? "" } : null} />
      </div>
    </div>
  );
}
