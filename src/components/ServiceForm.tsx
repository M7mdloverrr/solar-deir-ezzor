"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { serviceRequestAction } from "@/app/actions/public";
import { useI18n } from "./I18nProvider";
import { ImagePicker } from "./ImagePicker";

export function ServiceForm({ types, initialType, user }: { types: { id: string; name: string }[]; initialType?: string; user: { name: string; phone: string } | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form className="card space-y-3 p-4" onSubmit={async (e) => {
      e.preventDefault();
      if (busy) return;
      setBusy(true); setErr("");
      try {
        const r = await serviceRequestAction(new FormData(e.currentTarget));
        if (r.ok) return router.push(`/services/request/${r.number}?t=${r.token}&new=1`);
        setErr(t(r.error));
      } catch { setErr(t("c.offline")); }
      setBusy(false);
    }}>
      <label className="block"><span className="label">{t("svc.type")} *</span>
        <select name="serviceTypeId" required defaultValue={initialType ?? ""} className="input">
          <option value="" disabled>—</option>
          {types.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="label">{t("c.name")} *</span><input name="name" required defaultValue={user?.name} className="input" /></label>
        <label><span className="label">{t("c.phone")} *</span><input name="phone" required defaultValue={user?.phone} className="input" dir="ltr" inputMode="tel" /></label>
        <label><span className="label">{t("co.governorate")}</span><input name="governorate" className="input" defaultValue="دير الزور" /></label>
        <label><span className="label">{t("svc.preferred")}</span><input name="preferredDate" type="datetime-local" className="input" /></label>
      </div>
      <label className="block"><span className="label">{t("c.address")} *</span><input name="address" required className="input" /></label>
      <label className="block"><span className="label">{t("svc.description")} *</span><textarea name="description" required rows={4} className="input" /></label>
      <ImagePicker name="photos" multiple label={t("svc.photos")} />
      {err && <p className="rounded-xl bg-danger/10 p-2 text-sm font-bold text-danger">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("c.sending") : t("svc.submit")}</button>
    </form>
  );
}
