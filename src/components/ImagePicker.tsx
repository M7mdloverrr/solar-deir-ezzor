"use client";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "./I18nProvider";

/** File input that offers camera capture and gallery on phones (Android WebView / iOS Safari), with previews. */
export function ImagePicker({ name, label, required, multiple, max = 6 }: { name: string; label: string; required?: boolean; multiple?: boolean; max?: number }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  function sync(src: HTMLInputElement) {
    const files = Array.from(src.files || []).slice(0, multiple ? max : 1);
    if (src !== ref.current && ref.current) {
      const dt = new DataTransfer();
      if (multiple) Array.from(ref.current.files || []).forEach((f) => dt.items.add(f));
      files.forEach((f) => dt.items.add(f));
      ref.current.files = dt.files;
    }
    const all = Array.from(ref.current?.files || []).slice(0, multiple ? max : 1);
    setPreviews(all.map((f) => URL.createObjectURL(f)));
  }
  return (
    <div>
      <span className="label">{label}{required ? " *" : ""}</span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={() => cam.current?.click()}>📷 {t("c.camera")}</button>
        <button type="button" className="btn-ghost" onClick={() => ref.current?.click()}>🖼️ {t("c.gallery")}</button>
      </div>
      <input ref={ref} name={name} type="file" accept="image/*" multiple={multiple} required={required} className="sr-only" onChange={(e) => sync(e.currentTarget)} />
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => sync(e.currentTarget)} />
      {!!previews.length && (
        <div className="mt-2 flex flex-wrap gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {previews.map((u) => <img key={u} src={u} alt="" className="h-20 w-20 rounded-lg border border-line object-cover" />)}
        </div>
      )}
    </div>
  );
}
