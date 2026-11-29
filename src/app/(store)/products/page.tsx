import { getT } from "@/i18n/server";
import { ProductListing } from "@/components/ProductListing";

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const t = await getT();
  return <ProductListing sp={await searchParams} basePath="/products" title={t("nav.products")} />;
}
