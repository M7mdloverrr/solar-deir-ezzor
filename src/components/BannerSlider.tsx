"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type Slide = { id: string; image: string; title: string; subtitle: string; link: string | null };

export function BannerSlider({ slides }: { slides: Slide[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const h = setInterval(() => setI((x) => (x + 1) % slides.length), 6000);
    return () => clearInterval(h);
  }, [slides.length]);
  useEffect(() => {
    const el = ref.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }, [i]);
  if (!slides.length) return null;
  return (
    <div className="relative">
      <div ref={ref} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-2xl">
        {slides.map((s, k) => {
          const inner = (
            <div className="relative aspect-[16/8] w-full shrink-0 sm:aspect-[16/6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image} alt={s.title} className="absolute inset-0 h-full w-full object-cover" loading={k === 0 ? "eager" : "lazy"} fetchPriority={k === 0 ? "high" : "auto"} />
              {(s.title || s.subtitle) && (
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/70 via-black/20 to-transparent p-4 text-white sm:p-8">
                  <h2 className="text-xl font-black drop-shadow sm:text-4xl">{s.title}</h2>
                  {s.subtitle && <p className="mt-1 max-w-xl text-sm font-medium text-gold sm:text-lg">{s.subtitle}</p>}
                </div>
              )}
            </div>
          );
          return (
            <div key={s.id} className="w-full shrink-0 snap-start">
              {s.link ? <Link href={s.link}>{inner}</Link> : inner}
            </div>
          );
        })}
      </div>
      {slides.length > 1 && (
        <div className="absolute bottom-2 inset-x-0 flex justify-center gap-1.5">
          {slides.map((s, k) => (
            <button key={s.id} aria-label={`${k + 1}`} onClick={() => setI(k)} className={`h-2 rounded-full transition-all ${k === i ? "w-6 bg-gold" : "w-2 bg-white/70"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
