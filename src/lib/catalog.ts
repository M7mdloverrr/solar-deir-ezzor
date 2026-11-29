import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { publicUrl } from "./storage";
import { effectivePrice } from "./money";

export const cardSelect = {
  id: true, slug: true, sku: true, nameAr: true, nameEn: true, nameDe: true, price: true, discountPrice: true, discountEndsAt: true,
  availability: true, stock: true, soldCount: true, createdAt: true,
  brand: { select: { name: true, slug: true } },
  images: { select: { path: true }, orderBy: { sortOrder: "asc" }, take: 1 },
} satisfies Prisma.ProductSelect;

export type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;
export type CardProduct = ReturnType<typeof toCard>;

export function toCard(p: CardRow) {
  return {
    id: p.id, slug: p.slug, sku: p.sku, nameAr: p.nameAr, nameEn: p.nameEn, nameDe: p.nameDe,
    price: p.price, finalPrice: effectivePrice(p), availability: effectiveAvailability(p),
    brand: p.brand?.name ?? null, image: publicUrl(p.images[0]?.path),
  };
}

export function effectiveAvailability(p: { availability: string; stock: number }) {
  if (p.availability === "in_stock" && p.stock <= 0) return "out_of_stock";
  return p.availability;
}

export async function cards(where: Prisma.ProductWhereInput, orderBy: Prisma.ProductOrderByWithRelationInput | Prisma.ProductOrderByWithRelationInput[], take = 12, skip = 0) {
  const rows = await db.product.findMany({ where: { active: true, ...where }, orderBy, take, skip, select: cardSelect });
  return rows.map(toCard);
}

export function discountWhere(): Prisma.ProductWhereInput {
  return { discountPrice: { not: null, gt: 0 }, OR: [{ discountEndsAt: null }, { discountEndsAt: { gt: new Date() } }] };
}

export async function categoryIdsWithChildren(slug: string) {
  const cat = await db.category.findUnique({ where: { slug }, include: { children: { select: { id: true, children: { select: { id: true } } } } } });
  if (!cat) return null;
  const ids = [cat.id, ...cat.children.flatMap((c) => [c.id, ...c.children.map((x) => x.id)])];
  return { cat, ids };
}

export type Spec = { key: string; value: string };
export function parseSpecs(s: string): Spec[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.filter((x) => x && typeof x.key === "string").map((x) => ({ key: String(x.key), value: String(x.value ?? "") })) : [];
  } catch {
    return [];
  }
}
