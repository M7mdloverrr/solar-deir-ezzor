"use client";
import Link from "next/link";
import { useState } from "react";
import { addToCart, compareStore, lineName, toggleId, type CartLine } from "@/lib/client/store";
import { formatMoney } from "@/lib/money";
import { waLink } from "@/lib/phone";
import { useI18n } from "./I18nProvider";
import { FavButton } from "./FavButton";
import { IcWhatsApp, IcCompare } from "./Icons";

export function ProductBuyBox({ line, whatsapp }: { line: Omit<CartLine, "qty">; whatsapp: string }) {
  const { t, locale, currency, rate } = useI18n();
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");
  const inCompare = compareStore.use().includes(line.id);
  const buyable = line.availability === "in_stock" || line.availability === "preorder";
  const waText = () =>
    `${t("cart.waIntro")}\n- ${lineName(line, locale)} (${line.sku}) × ${qty} = ${formatMoney(line.price * qty, currency, rate, locale)}\n${t("c.total")}: ${formatMoney(line.price * qty, currency, rate, locale)}`;
  return (
    <div className="card space-y-3 p-4">
      {buyable && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-line">
            <button className="px-3 py-2 text-lg font-bold" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="-">−</button>
            <input className="w-12 bg-transparent text-center font-bold outline-none" inputMode="numeric" value={qty} onChange={(e) => setQty(Math.max(1, Math.min(999, parseInt(e.target.value) || 1)))} aria-label={t("c.quantity")} />
            <button className="px-3 py-2 text-lg font-bold" onClick={() => setQty((q) => Math.min(999, q + 1))} aria-label="+">+</button>
          </div>
          <button
            className="btn-gold flex-1"
            onClick={() => {
              addToCart(line, qty);
              setMsg(t("p.added"));
            }}
          >
            🛒 {t(line.availability === "preorder" ? "p.preorder" : "p.addToCart")}
          </button>
        </div>
      )}
      {msg && (
        <div className="flex items-center justify-between rounded-xl bg-ok/10 px-3 py-2 text-sm font-bold text-ok">
          ✓ {msg} <Link href="/cart" className="underline">{t("cart.checkout")}</Link>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <a href={waLink(whatsapp, waText())} target="_blank" rel="noopener" className="btn-wa"><IcWhatsApp /> {t("p.orderWa")}</a>
        <FavButton id={line.id} withLabel />
        <button
          className={`btn-ghost ${inCompare ? "!border-accent !text-accent" : ""}`}
          onClick={() => {
            if (!toggleId(compareStore, line.id, 4)) setMsg(t("p.compareMax"));
          }}
        >
          <IcCompare /> {t(inCompare ? "p.inCompare" : "p.addCompare")}
        </button>
      </div>
      <p className="text-xs text-muted">{t("cart.waNote")}</p>
    </div>
  );
}
