import { db } from "./db";
import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient | typeof db;

export async function nextNumber(tx: Tx, key: string, prefix: string, pad = 5) {
  const c = await tx.counter.upsert({ where: { key }, create: { key, value: 1 }, update: { value: { increment: 1 } } });
  const y = new Date().getFullYear();
  return `${prefix}-${y}-${String(c.value).padStart(pad, "0")}`;
}

export function randomToken(bytes = 16) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}
