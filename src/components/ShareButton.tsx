"use client";
import { useI18n } from "./I18nProvider";

/** Uses the native share sheet (Android/iOS) when available, falls back to copying the link. */
export function ShareButton({ url, title, className = "btn-ghost" }: { url: string; title: string; className?: string }) {
  const { t } = useI18n();
  const abs = () => new URL(url, window.location.origin).toString();
  return (
    <button type="button" className={className} onClick={async () => {
        const u = abs();
        if (navigator.share) { try { await navigator.share({ title, url: u }); return; } catch { return; } }
        await navigator.clipboard?.writeText(u);
      }}>🔗 {t("c.share")}</button>
  );
}
