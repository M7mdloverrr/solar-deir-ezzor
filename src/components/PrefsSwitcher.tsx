"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCurrency, setLocale, setTheme } from "@/app/actions/prefs";
import { useI18n } from "./I18nProvider";

export function PrefsSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, currency, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const theme = typeof document !== "undefined" ? document.documentElement.dataset.theme : undefined;
  const run = (fn: () => Promise<void>, after?: () => void) =>
    start(async () => {
      await fn();
      after?.();
      router.refresh();
    });
  const sel = "rounded-lg border border-line bg-card px-2 py-1 text-xs font-bold text-fg";
  return (
    <div className={`flex items-center gap-1.5 ${pending ? "opacity-60" : ""}`}>
      <select aria-label={t("c.language")} className={sel} value={locale} onChange={(e) => run(() => setLocale(e.target.value))}>
        <option value="ar">العربية</option>
        <option value="en">English</option>
        <option value="de">Deutsch</option>
      </select>
      <select
        aria-label={t("c.theme")}
        className={sel}
        defaultValue={theme}
        onChange={(e) => {
          const v = e.target.value;
          document.documentElement.dataset.theme = v;
          run(() => setTheme(v));
        }}
      >
        <option value="light">{t("c.light")}</option>
        <option value="dark">{t("c.dark")}</option>
        <option value="solar">{t("c.solar")}</option>
      </select>
      {!compact && (
        <select aria-label={t("c.currency")} className={sel} value={currency} onChange={(e) => run(() => setCurrency(e.target.value))}>
          <option value="USD">USD $</option>
          <option value="SYP">{locale === "ar" ? "ل.س" : "SYP"}</option>
        </select>
      )}
    </div>
  );
}
