import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { LoginForm } from "@/components/AuthForms";

export default async function Login(props: PageProps<"/login">) {
  const sp = await props.searchParams;
  const u = await getUser();
  if (u) redirect(u.role === "customer" ? "/account" : u.role === "rep" ? "/rep" : "/admin");
  const t = await getT();
  return (
    <div className="container-x max-w-md py-8">
      <div className="card p-5"><h1 className="h-title mb-4">{t("auth.login")}</h1><LoginForm next={typeof sp.next === "string" ? sp.next : undefined} /></div>
    </div>
  );
}
