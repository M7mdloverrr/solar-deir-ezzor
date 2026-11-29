import { getPrefs, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { pickLocale } from "@/lib/fmt";
import { waLink } from "@/lib/phone";
import { InquiryForm } from "@/components/InquiryForm";

export default async function Contact() {
  const [t, { locale }, s] = await Promise.all([getT(), getPrefs(), getSettings()]);
  return (
    <div className="container-x grid gap-5 py-5 md:grid-cols-2">
      <div className="space-y-3">
        <h1 className="h-title">{t("nav.contact")}</h1>
        <div className="card space-y-3 p-4">
          <a href={waLink(s.whatsapp)} target="_blank" rel="noopener" className="btn-wa w-full">{t("c.whatsapp")}: <span dir="ltr">{s.phone}</span></a>
          <a href={`tel:+${s.whatsapp}`} className="btn-ghost w-full">📞 {t("c.call")}: <span dir="ltr">{s.phone}</span></a>
          <a href={`mailto:${s.email}`} className="btn-ghost w-full">✉️ {s.email}</a>
          <p className="text-sm">📍 {pickLocale(s, "address", locale)}</p>
        </div>
      </div>
      <InquiryForm />
    </div>
  );
}
