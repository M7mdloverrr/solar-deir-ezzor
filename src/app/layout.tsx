import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { getPrefs, clientMessages } from "@/i18n/server";
import { getRate, getSettings } from "@/lib/settings";
import { I18nProvider } from "@/components/I18nProvider";
import { AppBridge } from "@/components/AppBridge";

const tajawal = localFont({
  src: [
    { path: "../../assets/fonts/Tajawal-Regular.ttf", weight: "400" },
    { path: "../../assets/fonts/Tajawal-Medium.ttf", weight: "500" },
    { path: "../../assets/fonts/Tajawal-Bold.ttf", weight: "700" },
    { path: "../../assets/fonts/Tajawal-Bold.ttf", weight: "800" },
  ],
  variable: "--font-tajawal",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "SOLAR DEIR EZZOR – الطاقة والكهرباء - دير الزور", template: "%s | SOLAR DEIR EZZOR" },
  description: "طاقة لمستقبل أفضل – ألواح شمسية، بطاريات، إنفرترات، مواد كهربائية وخدمات تركيب وصيانة في دير الزور",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SOLAR DEIR EZZOR", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b2d5b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [prefs, settings, rate] = await Promise.all([getPrefs(), getSettings(), getRate()]);
  const theme = prefs.theme ?? (settings.defaultTheme as string) ?? "light";
  return (
    <html lang={prefs.locale} dir={prefs.dir} data-theme={theme} className={tajawal.variable}>
      <body className="min-h-dvh antialiased">
        <I18nProvider value={{ locale: prefs.locale, dir: prefs.dir, currency: prefs.currency, rate, messages: clientMessages(prefs.locale) }}>
          {children}
          <AppBridge />
        </I18nProvider>
      </body>
    </html>
  );
}
