"use client";
import { formatMoney } from "@/lib/money";
import { useI18n } from "./I18nProvider";

export function Price({ usd, className }: { usd: number; className?: string }) {
  const { currency, rate, locale } = useI18n();
  return <span className={className}>{formatMoney(usd, currency, rate, locale)}</span>;
}
