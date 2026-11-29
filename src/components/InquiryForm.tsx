"use client";
import { useState } from "react";
import { inquiryAction } from "@/app/actions/public";
import { useI18n } from "./I18nProvider";

export function InquiryForm() {
  const { t } = useI18n();
  const [state, setState] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="card h-fit space-y-3 p-4" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      setBusy(true);
      try {
        const r = await inquiryAction(new FormData(form));
        setState({ ok: r.ok, msg: r.ok ? t("inq.sent") : t(r.error) });
        if (r.ok) form.reset();
      } catch { setState({ ok: false, msg: t("c.offline") }); }
      setBusy(false);
    }}>
      <h2 className="font-black">{t("inq.title")}</h2>
      <label className="block"><span className="label">{t("c.name")} *</span><input name="name" required className="input" /></label>
      <label className="block"><span className="label">{t("c.phone")} *</span><input name="phone" required className="input" dir="ltr" inputMode="tel" /></label>
      <label className="block"><span className="label">{t("inq.message")} *</span><textarea name="message" required rows={5} className="input" /></label>
      {state && <p className={`rounded-xl p-2 text-sm font-bold ${state.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>{state.msg}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("c.sending") : t("svc.submit")}</button>
    </form>
  );
}
