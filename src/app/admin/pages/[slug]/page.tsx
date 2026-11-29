import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { savePage } from "@/app/actions/admin/content";

export default async function EditPage(props: PageProps<"/admin/pages/[slug]">) {
  await requireStaffPage("content");
  const { slug } = await props.params;
  const t = await getT();
  const p = await db.page.findUnique({ where: { slug } });
  if (!p) notFound();
  return (
    <div className="space-y-3">
      <h1 className="h-title" dir="ltr">/{p.slug}</h1>
      <ActionForm action={savePage.bind(null, p.slug)} submit={t("c.save")} reset={false} className="card space-y-3 p-4">
        {(["Ar", "En", "De"] as const).map((l) => (
          <fieldset key={l} className="space-y-2" dir={l === "Ar" ? "rtl" : "ltr"}>
            <label className="block"><span className="label">{t("a.title")} ({l.toUpperCase()})</span><input name={`title${l}`} defaultValue={p[`title${l}`]} className="input" required={l === "Ar"} /></label>
            <label className="block"><span className="label">{t("a.body")} ({l.toUpperCase()})</span><textarea name={`body${l}`} defaultValue={p[`body${l}`]} rows={10} className="input font-mono text-sm" /></label>
          </fieldset>
        ))}
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" name="published" defaultChecked={p.published} /> {t("a.publish")}</label>
      </ActionForm>
    </div>
  );
}
