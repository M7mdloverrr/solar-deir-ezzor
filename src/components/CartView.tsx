"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { productsByIds } from "@/app/actions/catalog";
import { cartStore, lineName, setQty } from "@/lib/client/store";
import { formatMoney } from "@/lib/money";
import { waLink } from "@/lib/phone";
import { useI18n } from "./I18nProvider";
import { Price } from "./Price";
import { IcWhatsApp } from "./Icons";

export function CartView({ whatsapp }: { whatsapp: string }) {
  const { t, locale, currency, rate } = useI18n();
  const lines = cartStore.use();
  const [notice, setNotice] = useState("");
  // Refresh prices/availability from the server so the cart never shows stale data.
  useEffect(() => {
    const cur = cartStore.read();
    if (!cur.length) return;
    productsByIds(cur.map((l) => l.id)).then((fresh) => {
      const map = new Map(fresh.map((p) => [p.id, p]));
      let removed = false;
      const next = cartStore.read().flatMap((l) => {
        const p = map.get(l.id);
        if (!p || (p.availability !== "in_stock" && p.availability !== "preorder")) {
          removed = true;
          return [];
        }
        return [{ ...l, nameAr: p.nameAr, nameEn: p.nameEn, nameDe: p.nameDe, price: p.finalPrice, image: p.image || null, availability: p.availability }];
      });
      cartStore.write(next);
      if (removed) setNotice(t("cart.unavailable"));
    });
  }, [t]);
  const total = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const m = (v: number) => formatMoney(v, currency, rate, locale);
  const waText = [t("cart.waIntro"), ...lines.map((l) => `- ${lineName(l, locale)} (${l.sku}) × ${l.qty} = ${m(l.price * l.qty)}`), `${t("c.total")}: ${m(total)}`].join("\n");

  if (!lines.length)
    return (
      <div className="container-x py-16 text-center">
        <div className="text-6xl">🛒</div>
        <p className="mt-3 text-lg font-bold">{t("cart.empty")}</p>
        {notice && <p className="mt-2 text-sm text-danger">{notice}</p>}
        <Link href="/products" className="btn-primary mt-5">{t("cart.continue")}</Link>
      </div>
    );
  return (
    <div className="container-x grid gap-5 py-5 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <h1 className="h-title mb-3">{t("cart.title")}</h1>
        {notice && <p className="mb-3 rounded-xl bg-danger/10 p-3 text-sm font-bold text-danger">{notice}</p>}
        <div className="space-y-2">
          {lines.map((l) => (
            <div key={l.id} className="card flex gap-3 p-3">
              <Link href={`/p/${l.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                {l.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="h-full w-full object-contain" />
                ) : <span className="grid h-full place-items-center text-3xl">☀️</span>}
              </Link>
              <div className="flex flex-1 flex-col gap-1">
                <Link href={`/p/${l.slug}`} className="text-sm font-bold">{lineName(l, locale)}</Link>
                {l.availability === "preorder" && <span className="badge w-fit bg-accent/15 text-accent">{t("p.av.preorder")}</span>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center rounded-lg border border-line">
                    <button className="px-2.5 py-1 font-bold" onClick={() => setQty(l.id, l.qty - 1)} aria-label="-">−</button>
                    <span className="w-8 text-center text-sm font-bold">{l.qty}</span>
                    <button className="px-2.5 py-1 font-bold" onClick={() => setQty(l.id, l.qty + 1)} aria-label="+">+</button>
                  </div>
                  <Price usd={l.price * l.qty} className="font-black" />
                  <button className="text-xs font-bold text-danger" onClick={() => setQty(l.id, 0)}>{t("cart.remove")}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-40">
        <div className="flex justify-between text-lg font-black"><span>{t("c.subtotal")}</span><Price usd={total} /></div>
        <Link href="/checkout" className="btn-primary w-full">{t("cart.checkout")}</Link>
        <a href={waLink(whatsapp, waText)} target="_blank" rel="noopener" className="btn-wa w-full"><IcWhatsApp /> {t("p.orderWa")}</a>
        <p className="text-xs text-muted">{t("cart.waNote")}</p>
        <Link href="/products" className="block text-center text-sm font-bold text-accent">{t("cart.continue")}</Link>
      </aside>
    </div>
  );
}
