import { getSettings } from "@/lib/settings";
import { CartView } from "@/components/CartView";

export default async function CartPage() {
  const s = await getSettings();
  return <CartView whatsapp={s.whatsapp} />;
}
