import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getPrefs, getT } from "@/i18n/server";
import { fmtDate } from "@/lib/fmt";
import { waLink } from "@/lib/phone";
import { ActionForm } from "@/components/admin/ActionForm";
import { markInquiry } from "@/app/actions/admin/services";

export default async function Inquiries() {
  await requireStaffPage("content");
  const [t, { locale }] = await Promise.all([getT(), getPrefs()]);
  const rows = await db.inquiry.findMany({ orderBy: [{ status: "desc" }, { createdAt: "desc" }], take: 200 });
  return (
    <div className="space-y-3">
      <h1 className="h-title">{t("a.inquiries")}</h1>
      {rows.map((r) => (
        <section key={r.id} className={`card space-y-1 p-3 text-sm ${r.status === "handled" ? "opacity-60" : ""}`}>
          <p><b>{r.name}</b> · <span dir="ltr">{r.phone}</span> · <span className="text-xs text-muted">{fmtDate(r.createdAt, locale)}</span></p>
          <p className="whitespace-pre-wrap">{r.message}</p>
          <div className="flex gap-2"><a className="btn-wa !py-1" target="_blank" rel="noopener" href={waLink(r.phone)}>{t("c.whatsapp")}</a>{r.status === "new" && <ActionForm action={markInquiry.bind(null, r.id)} submit="✓" className="flex">{null}</ActionForm>}</div>
        </section>
      ))}
    </div>
  );
}
