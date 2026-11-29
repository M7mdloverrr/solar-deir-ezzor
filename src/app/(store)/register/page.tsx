import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { RegisterForm } from "@/components/AuthForms";

export default async function Register(props: PageProps<"/register">) {
  const sp = await props.searchParams;
  if (await getUser()) redirect("/account");
  const t = await getT();
  return (
    <div className="container-x max-w-md py-8">
      <div className="card p-5"><h1 className="h-title mb-4">{t("nav.register")}</h1><RegisterForm next={typeof sp.next === "string" ? sp.next : undefined} /></div>
    </div>
  );
}
