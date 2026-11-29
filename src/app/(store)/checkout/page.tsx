import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getPrefs } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { pickLocale } from "@/lib/fmt";
import { CheckoutForm } from "@/components/CheckoutForm";

export default async function CheckoutPage() {
  const [{ locale }, s, user] = await Promise.all([getPrefs(), getSettings(), getUser()]);
  const zones = await db.shippingZone.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const hasAccount = !!(await db.paymentAccount.count({ where: { active: true } }));
  const customer = user?.customer ? await db.customer.findUnique({ where: { id: user.customer.id } }) : null;
  return (
    <CheckoutForm
      zones={zones.map((z) => ({ id: z.id, name: pickLocale(z, "governorate", locale), home: z.homeDeliveryPrice, ship: z.shippingPrice, eta: pickLocale(z, "eta", locale) }))}
      options={{
        home: s.homeDeliveryEnabled === "true", pickup: s.pickupEnabled === "true", shipping: s.shippingEnabled === "true",
        cod: s.codEnabled === "true", sham: s.shamCashEnabled === "true" && hasAccount, pickupAddress: pickLocale(s, "pickupAddress", locale),
      }}
      user={user ? { name: user.name, phone: user.phone ?? customer?.phone ?? "", isCustomer: user.role === "customer" } : null}
      prefill={customer ? { governorate: customer.governorate ?? "", city: customer.city ?? "", district: customer.district ?? "", address: customer.address ?? "" } : null}
    />
  );
}
