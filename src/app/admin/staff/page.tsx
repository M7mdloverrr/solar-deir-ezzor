import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { parsePerms, REP_PERMISSIONS, STAFF_PERMISSIONS } from "@/lib/permissions";
import { fmtDate } from "@/lib/fmt";
import { ActionForm } from "@/components/admin/ActionForm";
import { createStaff, resetPassword, updateStaff } from "@/app/actions/admin/users";

export default async function Staff() {
  const me = await requireStaffPage("staff");
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const users = await db.user.findMany({ where: { role: { in: ["admin", "staff", "rep"] } }, orderBy: [{ role: "asc" }, { createdAt: "asc" }] });
  const Perms = ({ role, sel }: { role: string; sel: string[] }) => (
    <div className="col-span-full flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {(role === "rep" ? REP_PERMISSIONS : STAFF_PERMISSIONS).map((p) => <label key={p} className="flex items-center gap-1"><input type="checkbox" name="perm" value={p} defaultChecked={sel.includes(p)} />{t(`perm.${p}`)}</label>)}
    </div>
  );
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.staff")}</h1>
      <details className="card p-4">
        <summary className="cursor-pointer font-black">+ {t("a.newStaff")}</summary>
        <div className="mt-3">
          <ActionForm action={createStaff} submit={t("c.add")}>
            <label><span className="label">{t("c.name")} *</span><input name="name" required className="input" /></label>
            <label><span className="label">{t("auth.username")}</span><input name="username" dir="ltr" className="input" /></label>
            <label><span className="label">{t("c.phone")}</span><input name="phone" dir="ltr" inputMode="tel" className="input" /></label>
            <label><span className="label">{t("a.role")}</span><select name="role" className="input"><option value="rep">{t("a.role.rep")}</option><option value="staff">{t("a.role.staff")}</option>{me.role === "admin" && <option value="admin">{t("a.role.admin")}</option>}</select></label>
            <p className="col-span-full text-xs text-muted">{t("a.permissions")}: {t("a.role.staff")}</p>
            <Perms role="staff" sel={[]} />
            <p className="col-span-full text-xs text-muted">{t("a.permissions")}: {t("a.role.rep")}</p>
            <Perms role="rep" sel={["rep_collect_cash"]} />
          </ActionForm>
        </div>
      </details>
      <div className="space-y-3">
        {users.map((u) => (
          <details key={u.id} className={`card p-4 ${u.active ? "" : "opacity-60"}`}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-2">
              <b>{u.name}</b><span className="badge bg-soft">{t(`a.role.${u.role}`)}</span><span dir="ltr" className="text-xs text-muted">{u.username ?? u.phone}</span>
              {!u.active && <span className="badge bg-danger/10 text-danger">{t("c.inactive")}</span>}
              <span className="text-xs text-muted">{u.lastLoginAt ? fmtDate(u.lastLoginAt, locale) : ""}</span>
            </summary>
            {(u.role !== "admin" || me.role === "admin") && (
              <div className="mt-3 space-y-3">
                <ActionForm action={updateStaff.bind(null, u.id)} submit={t("c.save")} reset={false}>
                  <label><span className="label">{t("c.name")}</span><input name="name" defaultValue={u.name} className="input" /></label>
                  <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="active" defaultChecked={u.active} />{t("a.visible")}</label>
                  {u.role !== "admin" && <Perms role={u.role} sel={parsePerms(u.permissions)} />}
                </ActionForm>
                <ActionForm action={resetPassword.bind(null, u.id)} submit={t("a.resetPassword")} className="flex flex-wrap gap-2">{null}</ActionForm>
              </div>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}
