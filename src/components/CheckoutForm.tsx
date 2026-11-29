"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { checkoutAction } from "@/app/actions/checkout";
import { cartStore, clearCart, lineName } from "@/lib/client/store";
import { useI18n } from "./I18nProvider";
import { Price } from "./Price";

type Zone = { id: string; name: string; home: number | null; ship: number | null; eta: string };
type Opts = { home: boolean; pickup: boolean; shipping: boolean; cod: boolean; sham: boolean; pickupAddress: string };

export function CheckoutForm({ zones, options, user, prefill }: { zones: Zone[]; options: Opts; user: { name: string; phone: string; isCustomer: boolean } | null; prefill: { governorate: string; city: string; district: string; address: string } | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const lines = cartStore.use();
  const methods = (["home_delivery", "shipping", "pickup"] as const).filter((m) => (m === "home_delivery" ? options.home && zones.some((z) => z.home != null) : m === "shipping" ? options.shipping && zones.some((z) => z.ship != null) : options.pickup));
  const pays = (["sham_cash", "cod"] as const).filter((p) => (p === "cod" ? options.cod : options.sham));
  const [delivery, setDelivery] = useState<(typeof methods)[number]>(methods[0] ?? "pickup");
  const [pay, setPay] = useState<(typeof pays)[number] | undefined>(pays[0]);
  const [zoneId, setZoneId] = useState(() => zones.find((z) => z.name === prefill?.governorate)?.id ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mkAccount, setMkAccount] = useState(false);
  const keyRef = useRef("");
  useEffect(() => {
    // One idempotency key per checkout attempt; survives double-clicks and retries after a dropped connection.
    const saved = sessionStorage.getItem("sdz_ckey");
    keyRef.current = saved || crypto.randomUUID();
    sessionStorage.setItem("sdz_ckey", keyRef.current);
  }, []);
  const availableZones = zones.filter((z) => (delivery === "home_delivery" ? z.home != null : delivery === "shipping" ? z.ship != null : false));
  const zone = availableZones.find((z) => z.id === zoneId);
  const fee = delivery === "pickup" ? 0 : zone ? (delivery === "home_delivery" ? zone.home! : zone.ship!) : 0;
  const subtotal = useMemo(() => lines.reduce((a, l) => a + l.price * l.qty, 0), [lines]);
  const hasPre = lines.some((l) => l.availability === "preorder");

  if (!lines.length)
    return (
      <div className="container-x py-16 text-center">
        <p className="text-lg font-bold">{t("cart.empty")}</p>
        <Link href="/products" className="btn-primary mt-4">{t("cart.continue")}</Link>
      </div>
    );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    if (!pay) return setErr(t("co.noPaymentAccount"));
    setBusy(true);
    setErr("");
    try {
      const r = await checkoutAction({
        idempotencyKey: keyRef.current,
        lines: lines.map((l) => ({ id: l.id, qty: l.qty })),
        name: String(f.get("name") || ""), phone: String(f.get("phone") || ""),
        governorate: delivery === "pickup" ? String(f.get("gov_text") || "") : zone?.name,
        city: String(f.get("city") || ""), district: String(f.get("district") || ""), address: String(f.get("address") || ""), notes: String(f.get("notes") || ""),
        deliveryMethod: delivery, zoneId: delivery === "pickup" ? undefined : zoneId, paymentMethod: pay,
        password: mkAccount ? String(f.get("password") || "") : undefined,
      });
      if (r.ok) {
        clearCart();
        sessionStorage.removeItem("sdz_ckey");
        router.replace(`/order/${r.number}?t=${r.token}&new=1`);
        return;
      }
      setErr(t(r.error, r.params));
    } catch {
      setErr(t("c.offline"));
    }
    setBusy(false);
  }

  const radio = (active: boolean) => `card flex cursor-pointer items-start gap-3 p-3 ${active ? "!border-accent ring-2 ring-accent/20" : ""}`;
  return (
    <form onSubmit={submit} className="container-x grid gap-5 py-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <h1 className="h-title">{t("co.title")}</h1>
        <section className="card space-y-3 p-4">
          <h2 className="font-black">{t("co.contact")}</h2>
          {user && <p className="text-sm text-muted">{t("co.loggedInAs")} <b>{user.name}</b></p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="label">{t("c.name")} *</span><input name="name" required defaultValue={user?.name} className="input" autoComplete="name" /></label>
            <label><span className="label">{t("c.phone")} *</span><input name="phone" required defaultValue={user?.phone} className="input" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="09xx xxx xxx" /></label>
          </div>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="font-black">{t("co.delivery")}</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {methods.map((m) => (
              <label key={m} className={radio(delivery === m)}>
                <input type="radio" name="delivery" checked={delivery === m} onChange={() => { setDelivery(m); setZoneId(""); }} className="mt-1" />
                <span className="text-sm font-bold">{t(`co.${m}`)}</span>
              </label>
            ))}
          </div>
          {delivery === "pickup" ? (
            <p className="rounded-xl bg-soft p-3 text-sm">📍 {t("co.pickupAt")}: <b>{options.pickupAddress}</b></p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2"><span className="label">{t("co.governorate")} *</span>
                <select required value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="input">
                  <option value="">{t("co.selectGov")}</option>
                  {availableZones.map((z) => <option key={z.id} value={z.id}>{z.name}{z.eta ? ` – ${z.eta}` : ""}</option>)}
                </select>
              </label>
              <label><span className="label">{t("co.city")}</span><input name="city" defaultValue={prefill?.city} className="input" /></label>
              <label><span className="label">{t("co.district")}</span><input name="district" defaultValue={prefill?.district} className="input" /></label>
              <label className="sm:col-span-2"><span className="label">{t("co.address")} *</span><textarea name="address" required defaultValue={prefill?.address} rows={2} className="input" /></label>
            </div>
          )}
          <label className="block"><span className="label">{t("co.notes")}</span><textarea name="notes" rows={2} className="input" /></label>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="font-black">{t("co.payment")}</h2>
          {!pays.length && <p className="text-sm text-danger">{t("co.noPaymentAccount")}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {pays.map((p) => (
              <label key={p} className={radio(pay === p)}>
                <input type="radio" name="pay" checked={pay === p} onChange={() => setPay(p)} className="mt-1" />
                <span><span className="block text-sm font-bold">{p === "sham_cash" ? "💳 " : "💵 "}{t(`co.${p}`)}</span><span className="text-xs text-muted">{t(p === "sham_cash" ? "co.shamCashHint" : "co.codHint")}</span></span>
              </label>
            ))}
          </div>
        </section>
        {!user && (
          <section className="card space-y-3 p-4">
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={mkAccount} onChange={(e) => setMkAccount(e.target.checked)} />{t("co.createAccount")}</label>
            {mkAccount && <label className="block max-w-sm"><span className="label">{t("co.password")}</span><input name="password" type="password" minLength={4} required className="input" autoComplete="new-password" /></label>}
          </section>
        )}
      </div>
      <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-40">
        <h2 className="font-black">{t("o.items")}</h2>
        <ul className="space-y-1.5 text-sm">
          {lines.map((l) => <li key={l.id} className="flex justify-between gap-2"><span><LineName l={l} /> × {l.qty}</span><Price usd={l.price * l.qty} className="shrink-0 font-bold" /></li>)}
        </ul>
        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><span>{t("c.subtotal")}</span><Price usd={subtotal} /></div>
          <div className="flex justify-between"><span>{t("co.shippingFee")}</span>{fee ? <Price usd={fee} /> : <span>{delivery === "pickup" ? t("co.free") : "—"}</span>}</div>
          <div className="flex justify-between text-lg font-black"><span>{t("c.total")}</span><Price usd={subtotal + fee} /></div>
        </div>
        {hasPre && <p className="rounded-xl bg-accent/10 p-2 text-xs text-accent">{t("co.preorderNote")}</p>}
        {err && <p className="rounded-xl bg-danger/10 p-2 text-sm font-bold text-danger" role="alert">{err}</p>}
        <button className="btn-gold w-full !py-3 text-base" disabled={busy || !pay}>{busy ? t("co.placing") : t("co.place")}</button>
      </aside>
    </form>
  );
}

function LineName({ l }: { l: { nameAr: string; nameEn: string; nameDe: string } }) {
  const { locale } = useI18n();
  return <>{lineName(l, locale)}</>;
}
