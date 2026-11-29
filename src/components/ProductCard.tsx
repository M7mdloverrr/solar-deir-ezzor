"use client";
import Link from "next/link";
import { addToCart, lineName } from "@/lib/client/store";
import { useI18n } from "./I18nProvider";
import { Price } from "./Price";
import { FavButton } from "./FavButton";
import { useState } from "react";

export type CardP = {
  id: string; slug: string; sku: string; nameAr: string; nameEn: string; nameDe: string;
  price: number; finalPrice: number; availability: string; brand: string | null; image: string | null;
};

export const AV_COLORS: Record<string, string> = {
  in_stock: "bg-ok/15 text-ok",
  preorder: "bg-accent/15 text-accent",
  out_of_stock: "bg-danger/15 text-danger",
  coming_soon: "bg-gold/25 text-fg",
};

export function ProductCard({ p }: { p: CardP }) {
  const { t, locale } = useI18n();
  const [added, setAdded] = useState(false);
  const name = lineName(p, locale);
  const buyable = p.availability === "in_stock" || p.availability === "preorder";
  const off = p.finalPrice < p.price ? Math.round((1 - p.finalPrice / p.price) * 100) : 0;
  return (
    <div className="card group relative flex flex-col overflow-hidden">
      <Link href={`/p/${p.slug}`} className="relative block aspect-square bg-white">
        {p.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.image} alt={name} loading="lazy" decoding="async" className="h-full w-full object-contain p-2 transition group-hover:scale-[1.03]" />
        ) : (
          <div className="grid h-full place-items-center text-5xl">☀️</div>
        )}
        {off > 0 && <span className="badge absolute top-2 start-2 bg-danger text-white">-{off}%</span>}
      </Link>
      <div className="absolute top-2 end-2"><FavButton id={p.id} /></div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {p.brand && <span className="text-[11px] font-bold uppercase text-accent">{p.brand}</span>}
        <Link href={`/p/${p.slug}`} className="line-clamp-2 min-h-10 text-sm font-bold leading-5">{name}</Link>
        <span className={`badge w-fit ${AV_COLORS[p.availability] ?? ""}`}>{t(`p.av.${p.availability}`)}</span>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div className="leading-tight">
            <Price usd={p.finalPrice} className="block text-base font-black text-primary dark:text-accent" />
            {off > 0 && <Price usd={p.price} className="text-xs text-muted line-through" />}
          </div>
          {buyable && (
            <button
              className="btn-gold btn-sm"
              onClick={() => {
                addToCart({ id: p.id, slug: p.slug, sku: p.sku, nameAr: p.nameAr, nameEn: p.nameEn, nameDe: p.nameDe, price: p.finalPrice, image: p.image, availability: p.availability });
                setAdded(true);
                setTimeout(() => setAdded(false), 1500);
              }}
            >
              {added ? "✓" : "+"} {t(added ? "p.added" : p.availability === "preorder" ? "p.preorder" : "p.addToCart")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
