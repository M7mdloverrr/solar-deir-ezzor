"use client";
import { cartStore } from "@/lib/client/store";

export function CartBadge() {
  const n = cartStore.use().reduce((a, l) => a + l.qty, 0);
  if (!n) return null;
  return <span className="absolute -top-1 -end-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-black text-gold-fg">{n}</span>;
}
