"use client";
import { useEffect } from "react";

/** Registers the service worker and wires the Android back button to browser history (Capacitor). */
export function AppBridge() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: Record<string, unknown> } }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    const App = cap.Plugins?.App as
      | { addListener: (e: string, cb: (d: { canGoBack: boolean }) => void) => Promise<{ remove: () => void }>; minimizeApp: () => void }
      | undefined;
    if (!App) return;
    let handle: { remove: () => void } | undefined;
    App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack || window.history.length > 1) window.history.back();
      else App.minimizeApp();
    }).then((h) => (handle = h));
    return () => handle?.remove();
  }, []);
  return null;
}
