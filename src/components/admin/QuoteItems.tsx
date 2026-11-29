"use client";
import { useState } from "react";
import { useI18n } from "@/components/I18nProvider";

type P = { id: string; label: string; price: number };
export function QuoteItems({ products }: { products: P[] }) {
  const { t } = useI18n();
  const [rows, setRows] = useState([{ productId: "", quantity: 1, unitPrice: 0 }]);
  const set = (i: number, patch: Partial<(typeof rows)[0]>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = rows.reduce((s, r) => s + r.quantity * r.unitPrice, 0);
  return (
    <div className="space-y-2 sm:col-span-3">
      <input type="hidden" name="items" value={JSON.stringify(rows.filter((r) => r.productId))} />
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_5rem_7rem_2rem] gap-2">
          <select className="input" value={r.productId} aria-label="product" onChange={(e) => set(i, { productId: e.target.value, unitPrice: products.find((p) => p.id === e.target.value)?.price ?? 0 })}>
            <option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <input className="input" type="number" min={1} value={r.quantity} aria-label="qty" onChange={(e) => set(i, { quantity: Math.max(1, Number(e.target.value)) })} />
          <input className="input" type="number" min={0} step="any" value={r.unitPrice} aria-label="price" onChange={(e) => set(i, { unitPrice: Number(e.target.value) })} />
          <button type="button" className="btn-ghost !px-1" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label="remove">✕</button>
        </div>
      ))}
      <div className="flex items-center justify-between"><button type="button" className="btn-ghost" onClick={() => setRows((x) => [...x, { productId: "", quantity: 1, unitPrice: 0 }])}>+ {t("a.quote.addItem")}</button><b dir="ltr">{total.toFixed(2)} $</b></div>
    </div>
  );
}
