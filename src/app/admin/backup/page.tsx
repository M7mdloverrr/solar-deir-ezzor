import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate } from "@/lib/fmt";
import { listBackups } from "@/lib/backup";

export default async function Backup(props: PageProps<"/admin/backup">) {
  const u = await requireStaffPage("backup");
  const sp = await props.searchParams;
  const [t, { locale }, list] = await Promise.all([getT(), getPrefs(), listBackups()]);
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.backup")}</h1>
      {sp.restored && <p className="card border-green-500 p-3 font-bold text-green-700">{t("a.restoreStaged")}</p>}
      {sp.error && <p className="card border-red-500 p-3 font-bold text-red-700">{t("a.restoreInvalid")}</p>}
      <section className="card space-y-2 p-4">
        <a href="/api/admin/backup?new=1" className="btn-primary">💾 {t("a.backupDownload")}</a>
        <p className="text-xs text-muted">{t("a.backupHint")}</p>
        <table className="table text-sm"><tbody>{list.map((b) => <tr key={b.name}><td dir="ltr">{b.name}</td><td>{fmtDate(b.date, locale)}</td><td dir="ltr">{(b.size / 1048576).toFixed(1)} MB</td><td><a className="text-accent" href={`/api/admin/backup?file=${encodeURIComponent(b.name)}`}>⬇</a></td></tr>)}</tbody></table>
      </section>
      {u.role === "admin" && (
        <section className="card space-y-2 p-4">
          <h2 className="font-black">{t("a.restore")}</h2>
          <p className="text-sm text-red-600">{t("a.restoreWarn")}</p>
          <form action="/api/admin/backup" method="post" encType="multipart/form-data" className="flex flex-wrap items-center gap-2">
            <input type="file" name="file" accept=".zip,application/zip" required className="input max-w-sm" />
            <button className="btn-ghost border-red-500 text-red-600">{t("a.restore")}</button>
          </form>
        </section>
      )}
    </div>
  );
}
