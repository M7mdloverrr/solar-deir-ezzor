import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { parseSpecs } from "@/lib/catalog";
import { ProductForm } from "@/components/admin/ProductForm";

export default async function EditProduct(props: PageProps<"/admin/products/[id]">) {
  await requireStaffPage("products");
  const { id } = await props.params;
  const sp = await props.searchParams;
  const t = await getT();
  const p = id === "new" ? null : await db.product.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: "asc" } } } });
  if (id !== "new" && !p) notFound();
  const [cats, brands] = await Promise.all([
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], select: { id: true, nameAr: true, parentId: true } }),
    db.brand.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  const parents = new Map(cats.map((c) => [c.id, c.nameAr]));
  return (
    <div className="space-y-3">
      <h1 className="h-title">{p ? p.nameAr : t("a.newProduct")}</h1>
      {sp.saved && <p className="rounded-xl bg-ok/10 p-2 font-bold text-ok">{t("c.saved")}</p>}
      <ProductForm
        p={p ? { ...p, discountEndsAt: p.discountEndsAt?.toISOString().slice(0, 10) ?? "", specsText: parseSpecs(p.specs).map((s) => `${s.key}: ${s.value}`).join("\n"), images: p.images.map((i) => ({ id: i.id, path: i.path })) } : null}
        cats={cats.map((c) => ({ id: c.id, name: c.parentId ? `${parents.get(c.parentId)} › ${c.nameAr}` : c.nameAr }))}
        brands={brands}
      />
    </div>
  );
}
