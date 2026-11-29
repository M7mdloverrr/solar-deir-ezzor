import { requireRole } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { PasswordForm } from "@/components/AuthForms";

export default async function PasswordPage(props: PageProps<"/account/password">) {
  const sp = await props.searchParams;
  const u = await requireRole(["admin", "staff", "rep", "customer"], "/account/password");
  const t = await getT();
  return (
    <div className="container-x max-w-md py-8">
      <div className="card p-5">
        <h1 className="h-title mb-2">{t("auth.changePassword")}</h1>
        {(sp.must || u.mustChangePassword) && <p className="mb-3 rounded-xl bg-amber-100 p-2 text-sm font-bold text-amber-900">{t("auth.mustChange")}</p>}
        <PasswordForm staff={u.role !== "customer"} />
      </div>
    </div>
  );
}
