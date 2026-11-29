"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fileOrNull, removeStored, saveImage, savePdf, UploadError } from "@/lib/storage";

const AV = ["in_stock", "preorder", "out_of_stock", "coming_soon"];
const num = (v: FormDataEntryValue | null) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : null; };
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();
export const slugify = async (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);

export async function saveProduct(_: unknown, fd: FormData): Promise<{ error?: string } | undefined> {
  let u;
  try { u = await assertStaff("products"); } catch (e) { if (e instanceof AuthError) return { error: "c.forbidden" }; throw e; }
  const id = str(fd.get("id"));
  const price = num(fd.get("price"));
  const sku = str(fd.get("sku")).toUpperCase();
  const nameAr = str(fd.get("nameAr"));
  if (!sku || !nameAr || price == null || price < 0) return { error: "c.required" };
  const specs = str(fd.get("specs")).split("\n").map((l) => l.split(/[:=]/)).filter((p) => p.length >= 2 && p[0].trim()).map((p) => ({ key: p[0].trim(), value: p.slice(1).join(":").trim() }));
  const disc = num(fd.get("discountPrice"));
  const ends = str(fd.get("discountEndsAt"));
  const data = {
    sku, nameAr, nameEn: str(fd.get("nameEn")) || nameAr, nameDe: str(fd.get("nameDe")) || str(fd.get("nameEn")) || nameAr,
    descAr: str(fd.get("descAr")), descEn: str(fd.get("descEn")), descDe: str(fd.get("descDe")), model: str(fd.get("model")) || null,
    categoryId: str(fd.get("categoryId")) || null, brandId: str(fd.get("brandId")) || null,
    purchasePrice: num(fd.get("purchasePrice")) ?? 0, price, discountPrice: disc && disc > 0 && disc < price ? disc : null, discountEndsAt: ends ? new Date(ends) : null,
    stock: Math.max(0, Math.round(num(fd.get("stock")) ?? 0)), lowStockThreshold: Math.max(0, Math.round(num(fd.get("lowStockThreshold")) ?? 3)),
    warrantyAr: str(fd.get("warrantyAr")) || null, warrantyEn: str(fd.get("warrantyEn")) || null, warrantyDe: str(fd.get("warrantyDe")) || null,
    availability: AV.includes(str(fd.get("availability"))) ? str(fd.get("availability")) : "in_stock",
    specs: JSON.stringify(specs), featured: fd.get("featured") === "on", active: fd.get("active") === "on",
  };
  const dupe = await db.product.findFirst({ where: { sku, NOT: id ? { id } : undefined } });
  if (dupe) return { error: "a.skuTaken" };
  let pid = id;
  try {
    if (id) {
      const before = await db.product.findUniqueOrThrow({ where: { id }, select: { price: true, purchasePrice: true, stock: true, discountPrice: true } });
      await db.product.update({ where: { id }, data });
      await audit(u.id, "product_update", "product", id, { before, after: { price: data.price, purchasePrice: data.purchasePrice, stock: data.stock, discountPrice: data.discountPrice } }, before.price !== data.price || before.purchasePrice !== data.purchasePrice);
    } else {
      let slug = (await slugify(data.nameEn)) || sku.toLowerCase();
      if (await db.product.findUnique({ where: { slug } })) slug = `${slug}-${sku.toLowerCase()}`;
      pid = (await db.product.create({ data: { ...data, slug } })).id;
      await audit(u.id, "product_create", "product", pid, { sku });
    }
    const imgs = fd.getAll("images").map(fileOrNull).filter(Boolean) as File[];
    const count = await db.productImage.count({ where: { productId: pid } });
    for (const [i, f] of imgs.slice(0, 10).entries()) {
      const s = await saveImage(f, { dir: "products", max: 1200, quality: 78 });
      await db.productImage.create({ data: { productId: pid, path: s.path, sortOrder: count + i } });
    }
    const pdf = fileOrNull(fd.get("datasheet"));
    if (pdf) {
      const old = await db.product.findUnique({ where: { id: pid }, select: { datasheet: true } });
      const path = await savePdf(pdf, "datasheets");
      await db.product.update({ where: { id: pid }, data: { datasheet: path } });
      await removeStored(old?.datasheet);
    }
  } catch (e) {
    if (e instanceof UploadError) return { error: "a.uploadError" };
    throw e;
  }
  revalidatePath("/admin/products");
  redirect(`/admin/products/${pid}?saved=1`);
}

export async function deleteProductImage(imageId: string) {
  await assertStaff("products");
  const img = await db.productImage.delete({ where: { id: imageId } });
  await removeStored(img.path);
  return { ok: true };
}

export async function makeMainImage(imageId: string) {
  await assertStaff("products");
  const img = await db.productImage.findUniqueOrThrow({ where: { id: imageId } });
  const all = await db.productImage.findMany({ where: { productId: img.productId }, orderBy: { sortOrder: "asc" } });
  const ordered = [img, ...all.filter((x) => x.id !== img.id)];
  await db.$transaction(ordered.map((x, i) => db.productImage.update({ where: { id: x.id }, data: { sortOrder: i } })));
  return { ok: true };
}

export async function quickStock(productId: string, stock: number) {
  const u = await assertStaff("products");
  await db.product.update({ where: { id: productId }, data: { stock: Math.max(0, Math.round(stock)) } });
  await audit(u.id, "stock_set", "product", productId, { stock });
  return { ok: true };
}

export async function deleteProduct(productId: string) {
  const u = await assertStaff("products");
  const used = await db.orderItem.count({ where: { productId } });
  // Products with sales history are deactivated (orders keep frozen copies), unused ones are removed.
  if (used) await db.product.update({ where: { id: productId }, data: { active: false } });
  else {
    const imgs = await db.productImage.findMany({ where: { productId } });
    await db.product.delete({ where: { id: productId } });
    for (const i of imgs) await removeStored(i.path);
  }
  await audit(u.id, used ? "product_deactivate" : "product_delete", "product", productId);
  return { ok: true };
}
