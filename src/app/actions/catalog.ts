"use server";
import { db } from "@/lib/db";
import { cardSelect, toCard, parseSpecs } from "@/lib/catalog";

export async function productsByIds(ids: string[]) {
  const list = ids.filter((x) => typeof x === "string").slice(0, 100);
  if (!list.length) return [];
  const rows = await db.product.findMany({ where: { id: { in: list }, active: true }, select: { ...cardSelect, specs: true, model: true, warrantyAr: true, warrantyEn: true, warrantyDe: true } });
  return rows.map((r) => ({ ...toCard(r), specs: parseSpecs(r.specs), model: r.model, warrantyAr: r.warrantyAr, warrantyEn: r.warrantyEn, warrantyDe: r.warrantyDe }));
}
