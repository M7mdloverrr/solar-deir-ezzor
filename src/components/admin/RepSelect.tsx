"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useI18n } from "../I18nProvider";

export function RepSelect({ reps, value, action }: { reps: { id: string; name: string }[]; value: string; action: (repId: string | null) => Promise<unknown> }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select className="input max-w-xs" disabled={pending} defaultValue={value} onChange={(e) => { const v = e.target.value || null; start(async () => { await action(v); router.refresh(); }); }}>
      <option value="">{t("a.unassigned")}</option>
      {reps.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
  );
}
