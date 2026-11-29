"use client";
import { useSyncExternalStore } from "react";

export type CartLine = {
  id: string;
  slug: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  nameDe: string;
  price: number;
  image: string | null;
  availability: string;
  qty: number;
};

function makeStore<T>(key: string, initial: T) {
  let cache: T | null = null;
  const subs = new Set<() => void>();
  const read = (): T => {
    if (cache !== null) return cache;
    try {
      const raw = localStorage.getItem(key);
      cache = raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      cache = initial;
    }
    return cache!;
  };
  const write = (v: T) => {
    cache = v;
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
    subs.forEach((f) => f());
  };
  if (typeof window !== "undefined")
    window.addEventListener("storage", (e) => {
      if (e.key === key) {
        cache = null;
        subs.forEach((f) => f());
      }
    });
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => subs.delete(f);
  };
  const use = () => useSyncExternalStore(subscribe, read, () => initial);
  return { read, write, use };
}

const EMPTY_CART: CartLine[] = [];
const EMPTY_IDS: string[] = [];
export const cartStore = makeStore<CartLine[]>("sdz_cart", EMPTY_CART);
export const favStore = makeStore<string[]>("sdz_fav", EMPTY_IDS);
export const compareStore = makeStore<string[]>("sdz_compare", EMPTY_IDS);

export function addToCart(line: Omit<CartLine, "qty">, qty = 1) {
  const cur = cartStore.read();
  const i = cur.findIndex((l) => l.id === line.id);
  if (i >= 0) cartStore.write(cur.map((l, j) => (j === i ? { ...l, ...line, qty: Math.min(999, l.qty + qty) } : l)));
  else cartStore.write([...cur, { ...line, qty }]);
}
export function setQty(id: string, qty: number) {
  const cur = cartStore.read();
  cartStore.write(qty <= 0 ? cur.filter((l) => l.id !== id) : cur.map((l) => (l.id === id ? { ...l, qty: Math.min(999, qty) } : l)));
}
export function clearCart() {
  cartStore.write([]);
}
export function toggleId(store: typeof favStore, id: string, max?: number) {
  const cur = store.read();
  if (cur.includes(id)) store.write(cur.filter((x) => x !== id));
  else {
    if (max && cur.length >= max) return false;
    store.write([...cur, id]);
  }
  return true;
}
export function lineName(l: { nameAr: string; nameEn: string; nameDe: string }, locale: string) {
  return (locale === "en" ? l.nameEn : locale === "de" ? l.nameDe : l.nameAr) || l.nameAr;
}
