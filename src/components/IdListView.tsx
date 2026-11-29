"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { productsByIds } from "@/app/actions/catalog";
import { compareStore, favStore, lineName, toggleId } from "@/lib/client/store";
import { translateLabel } from "@/lib/client/specLabel";
import { useI18n } from "./I18nProvider";
import { ProductCard } from "./ProductCard";
import { Price } from "./Price";

type P = Awaited<ReturnType<typeof productsByIds>>[number];

function useProducts(ids: string[]) {
  const [list, setList] = useState<P[] | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    if (!key) return void setList([]);
    productsByIds(key.split(",")).then(setList);
  }, [key]);
  return list;
}

export function FavoritesView() {
  const { t } = useI18n();
  const ids = favStore.use();
  const list = useProducts(ids);
  return (
    <div className="container-x py-5">
      <h1 className="h-title mb-4">{t("nav.favorites")}</h1>
      {list === null ? <p className="text-muted">{t("c.loading")}</p> : list.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      ) : <div className="card p-10 text-center text-muted">{t("p.favEmpty")}</div>}
    </div>
  );
}

export function CompareView() {
  const { t, locale } = useI18n();
  const ids = compareStore.use();
  const list = useProducts(ids);
  if (list === null) return <div className="container-x py-5 text-muted">{t("c.loading")}</div>;
  const keys = Array.from(new Set(list.flatMap((p) => p.specs.map((s) => s.key))));
  return (
    <div className="container-x py-5">
      <h1 className="h-title mb-4">{t("nav.compare")}</h1>
      {!list.length ? <div className="card p-10 text-center text-muted">{t("p.compareEmpty")}</div> : (
        <div className="card overflow-x-auto">
          <table className="table min-w-[640px]">
            <thead>
              <tr>
                <th />
                {list.map((p) => (
                  <th key={p.id} className="min-w-40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.image && <img src={p.image} alt="" className="mb-2 h-24 w-full rounded-lg bg-white object-contain" />}
                    <Link href={`/p/${p.slug}`} className="text-fg">{lineName(p, locale)}</Link>
                    <button className="mt-1 block text-xs text-danger" onClick={() => toggleId(compareStore, p.id)}>{t("p.removeCompare")}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr><th>{t("c.price")}</th>{list.map((p) => <td key={p.id}><Price usd={p.finalPrice} className="font-black" /></td>)}</tr>
              <tr><th>{t("p.brand")}</th>{list.map((p) => <td key={p.id}>{p.brand}</td>)}</tr>
              <tr><th>{t("p.model")}</th>{list.map((p) => <td key={p.id} dir="ltr">{p.model}</td>)}</tr>
              <tr><th>{t("p.availability")}</th>{list.map((p) => <td key={p.id}>{t(`p.av.${p.availability}`)}</td>)}</tr>
              <tr><th>{t("p.warranty")}</th>{list.map((p) => <td key={p.id}>{(locale === "en" ? p.warrantyEn : locale === "de" ? p.warrantyDe : p.warrantyAr) || p.warrantyAr}</td>)}</tr>
              {keys.map((k) => (
                <tr key={k}><th>{translateLabel(t, k)}</th>{list.map((p) => <td key={p.id} dir="auto">{p.specs.find((s) => s.key === k)?.value ?? "—"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
