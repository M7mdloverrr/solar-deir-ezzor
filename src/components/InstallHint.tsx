"use client";
import { useEffect, useState } from "react";
import { useI18n } from "./I18nProvider";

type BIP = Event & { prompt: () => Promise<void> };

export function InstallHint() {
  const { t } = useI18n();
  const [evt, setEvt] = useState<BIP | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(true);
  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const h = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIP);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (standalone) return null;
  if (evt)
    return (
      <button className="btn-gold btn-sm" onClick={() => evt.prompt().then(() => setEvt(null))}>
        📲 {t("f.install")}
      </button>
    );
  if (ios) return <p className="text-xs opacity-85">📲 {t("f.installIos")}</p>;
  return null;
}
