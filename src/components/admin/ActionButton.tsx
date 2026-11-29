"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "../I18nProvider";

type R = { ok: boolean; error?: string } | unknown;

/** Runs a server action; optional prompt for a note and confirmation; shows translated errors. */
export function ActionButton({ action, label, className = "btn-ghost", confirm, prompt }: { action: (note?: string) => Promise<R>; label: string; className?: string; confirm?: string; prompt?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <span className="inline-flex flex-col">
      <button type="button" className={className} disabled={pending} onClick={() => {
        let note: string | undefined;
        if (prompt) { const v = window.prompt(prompt); if (v === null) return; note = v; }
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = (await action(note)) as { ok?: boolean; error?: string } | undefined;
          if (r && r.ok === false) setErr(t(r.error || "c.error")); else { setErr(""); router.refresh(); }
        });
      }}>{pending ? "…" : label}</button>
      {err && <span className="mt-1 text-xs font-bold text-danger">{err}</span>}
    </span>
  );
}
