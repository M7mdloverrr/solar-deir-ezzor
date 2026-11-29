"use client";
import { useState } from "react";
import { useI18n } from "./I18nProvider";

export function CopyButton({ text, className = "btn-ghost !px-2 !py-1 text-xs" }: { text: string; className?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
      }
      setDone(true); setTimeout(() => setDone(false), 1500);
    }}>{done ? t("c.copied") : t("c.copy")}</button>
  );
}
