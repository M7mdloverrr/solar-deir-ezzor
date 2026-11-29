"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { uploadReceiptAction } from "@/app/actions/receipt";
import { useI18n } from "./I18nProvider";
import { ImagePicker } from "./ImagePicker";

export function ReceiptUpload({ number, token }: { number: string; token?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      if (busy) return;
      const fd = new FormData(e.currentTarget);
      fd.set("number", number);
      if (token) fd.set("token", token);
      setBusy(true); setMsg(null);
      try {
        const r = await uploadReceiptAction(fd);
        setMsg({ ok: r.ok, text: r.ok ? t("o.receiptUploaded") : t(r.error || "c.error") });
        if (r.ok) router.refresh();
      } catch { setMsg({ ok: false, text: t("c.offline") }); }
      setBusy(false);
    }}>
      <ImagePicker name="receipt" required label={t("o.uploadReceipt")} />
      <label className="block"><span className="label">{t("o.transferNumber")} ({t("c.optional")})</span><input name="transferNumber" className="input" dir="ltr" inputMode="numeric" /></label>
      {msg && <p className={`rounded-xl p-2 text-sm font-bold ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`} role="status">{msg.text}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("c.uploading") : t("o.uploadReceipt")}</button>
    </form>
  );
}
