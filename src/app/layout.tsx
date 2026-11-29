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
  appleWebApp: {
    capable: true,
    title: "SOLAR DEIR EZZOR",
    statusBarStyle: "black-translucent",
    startupImage: [
      { url: "/icons/splash-1170x2532.png", media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/icons/splash-1179x2556.png", media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/icons/splash-1284x2778.png", media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/icons/splash-1290x2796.png", media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/icons/splash-750x1334.png", media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/icons/splash-828x1792.png", media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/icons/splash-1125x2436.png", media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/icons/splash-1242x2688.png", media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/icons/splash-1536x2048.png", media: "(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/icons/splash-1668x2388.png", media: "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/icons/splash-2048x2732.png", media: "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
    ],
  },
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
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
