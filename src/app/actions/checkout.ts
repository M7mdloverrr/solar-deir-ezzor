"use server";
import { getUser, createSession, hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { placeOrder, CheckoutError, type CheckoutInput } from "@/lib/orders";
import { normalizePhone } from "@/lib/phone";
import { getPrefs } from "@/i18n/server";

export type CheckoutResult = { ok: true; number: string; token: string } | { ok: false; error: string; params?: Record<string, string> };

export async function checkoutAction(input: CheckoutInput & { password?: string }): Promise<CheckoutResult> {
  try {
    const user = await getUser();
    const { locale } = await getPrefs();
    const customerId = user?.role === "customer" ? user.customer?.id ?? null : null;
    const r = await placeOrder({ ...input, locale }, { userCustomerId: customerId });
    // Optional account creation during guest checkout (phone + password, no email).
    if (!user && input.password && input.password.length >= 4) {
      const phone = normalizePhone(input.phone);
      const taken = await db.user.findUnique({ where: { phone } });
      const customer = await db.customer.findUnique({ where: { phone } });
      // Only link a brand-new customer record (this is its first order); never attach an existing customer history by phone alone.
      if (!taken && customer && !customer.userId && (await db.order.count({ where: { customerId: customer.id } })) === 1) {
        const u = await db.user.create({ data: { name: input.name.trim(), phone, passwordHash: await hashPassword(input.password), role: "customer", locale } });
        await db.customer.update({ where: { id: customer.id }, data: { userId: u.id } });
        await createSession(u.id, u.role);
      }
    }
    return { ok: true, number: r.number, token: r.accessToken };
  } catch (e) {
    if (e instanceof CheckoutError) return { ok: false, error: e.code, params: e.params };
    console.error(e);
    return { ok: false, error: "c.error" };
  }
}
