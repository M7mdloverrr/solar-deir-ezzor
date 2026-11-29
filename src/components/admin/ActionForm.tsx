"use client";
import { useActionState, startTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "../I18nProvider";
import { CopyButton } from "../CopyButton";

export type FormResult = { ok?: boolean; error?: string; creds?: { username: string; password: string; phone?: string } };

/** Generic form wrapper for server actions `(prev, fd) => FormResult`. Keeps inputs on error, refreshes on success. */
export function ActionForm({ action, submit, className = "grid gap-3 sm:grid-cols-3", children, reset = true }: { action: (p: FormResult, fd: FormData) => Promise<FormResult>; submit: string; className?: string; children: React.ReactNode; reset?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState(action, {});
  useEffect(() => { if (state.ok) { router.refresh(); if (reset && !state.creds) ref.current?.reset(); } }, [state, router, reset]);
  const c = state.creds;
  const msg = c ? `${t("a.shareCreds")}\n${t("auth.identifier")}: ${c.username}\n${t("auth.password")}: ${c.password}\n${typeof window !== "undefined" ? location.origin : ""}/login` : "";
  return (
    <form ref={ref} className={className} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => run(fd)); }}>
      {children}
      <div className="col-span-full flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "…" : submit}</button>
        {state.error && <span className="text-sm font-bold text-danger">{t(state.error)}</span>}
        {state.ok && !c && <span className="text-sm font-bold text-ok">✓ {t("c.saved")}</span>}
      </div>
      {c && (
        <div className="col-span-full rounded-xl border-2 border-gold bg-gold/10 p-3 text-sm">
          <p className="font-black">{t("a.tempPassword")}</p>
          <p dir="ltr" className="font-mono">{c.username} / {c.password}</p>
          <div className="mt-2 flex gap-2"><CopyButton text={msg} />{c.phone && <a className="btn-wa !py-1" target="_blank" rel="noopener" href={`https://wa.me/${c.phone}?text=${encodeURIComponent(msg)}`}>{t("c.whatsapp")}</a>}</div>
        </div>
      )}
    </form>
  );
}
