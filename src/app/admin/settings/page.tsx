import { requireStaffPage } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { getSettings, type SettingKey } from "@/lib/settings";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveSettings } from "@/app/actions/admin/content";

const TRI = ["storeName", "slogan", "address", "pickupAddress", "shippingInfo", "warrantyInfo", "aboutShort", "invoiceFooter"];
const LONG = ["shippingInfo", "warrantyInfo", "aboutShort"];

export default async function Settings() {
  await requireStaffPage("settings");
  const [t, s] = await Promise.all([getT(), getSettings()]);
  const v = (k: string) => s[k as SettingKey];
  return (
    <div className="space-y-4">
      <h1 className="h-title">{t("a.settings")}</h1>
      <ActionForm action={saveSettings} submit={t("c.save")} reset={false} className="space-y-4">
        <section className="card grid gap-3 p-4 sm:grid-cols-2">
          <h2 className="font-black sm:col-span-2">{t("a.set.contact")}</h2>
          <label><span className="label">WhatsApp ({t("a.set.waHint")})</span><input name="whatsapp" defaultValue={v("whatsapp")} dir="ltr" className="input" required /></label>
          <label><span className="label">{t("c.phone")}</span><input name="phone" defaultValue={v("phone")} dir="ltr" className="input" /></label>
          <label><span className="label">Email</span><input name="email" type="email" defaultValue={v("email")} dir="ltr" className="input" /></label>
          <label><span className="label">Facebook</span><input name="facebook" defaultValue={v("facebook")} dir="ltr" className="input" /></label>
          <label><span className="label">Instagram</span><input name="instagram" defaultValue={v("instagram")} dir="ltr" className="input" /></label>
        </section>
        <section className="card grid gap-3 p-4 sm:grid-cols-3">
          <h2 className="font-black sm:col-span-3">{t("a.set.texts")}</h2>
          {TRI.flatMap((b) => (["Ar", "En", "De"] as const).map((l) => (
            <label key={b + l}><span className="label">{t(`a.set.${b}`)} ({l.toUpperCase()})</span>
              {LONG.includes(b) ? <textarea name={b + l} defaultValue={v(b + l)} rows={3} dir={l === "Ar" ? "rtl" : "ltr"} className="input" /> : <input name={b + l} defaultValue={v(b + l)} dir={l === "Ar" ? "rtl" : "ltr"} className="input" />}
            </label>
          )))}
        </section>
        <section className="card grid gap-3 p-4 sm:grid-cols-3">
          <h2 className="font-black sm:col-span-3">{t("a.set.store")}</h2>
          <label><span className="label">{t("a.set.defaultLocale")}</span><select name="defaultLocale" defaultValue={v("defaultLocale")} className="input"><option value="ar">العربية</option><option value="en">English</option><option value="de">Deutsch</option></select></label>
          <label><span className="label">{t("a.set.defaultTheme")}</span><select name="defaultTheme" defaultValue={v("defaultTheme")} className="input">{["light", "dark", "solar"].map((x) => <option key={x} value={x}>{t(`c.${x}`)}</option>)}</select></label>
          <div />
          {["shamCashEnabled", "codEnabled", "homeDeliveryEnabled", "pickupEnabled", "shippingEnabled", "lowStockAlerts"].map((k) => (
            <label key={k} className="flex items-center gap-2"><input type="checkbox" name={k} defaultChecked={v(k) === "true"} /> {t(`a.set.${k}`)}</label>
          ))}
        </section>
      </ActionForm>
    </div>
  );
}
