"use client";

import Image from "next/image";
import { TarajiCtaLink } from "./taraji-cta-button";
import { useCallback, useEffect, useState } from "react";
import type { HeroSlideLink } from "../lib/hero-slides";
import { vitrineSlideSrc } from "../lib/vitrine-slides";

type Props = {
  slides: HeroSlideLink[];
};

export function HomeHeroCarousel({ slides }: Props) {
  const n = Math.min(5, Math.max(1, slides.length || 5));
  const [idx, setIdx] = useState(0);

  const go = useCallback(
    (d: number) => {
      setIdx((i) => {
        const next = i + d;
        if (next < 0) return n - 1;
        if (next >= n) return 0;
        return next;
      });
    },
    [n],
  );

  useEffect(() => {
    const t = setInterval(() => go(1), 6000);
    return () => clearInterval(t);
  }, [go]);

  const slide = slides[idx] ?? slides[0];
  const href = slide?.pathSlug ? `/p/${encodeURIComponent(slide.pathSlug)}` : "/#catalogue";

  return (
    <section className="relative bg-black">
      <div className="relative mx-auto max-w-7xl px-4 py-6 md:py-10">
        <div className="relative aspect-[16/10] max-h-[min(78vh,720px)] w-full overflow-hidden rounded-2xl border border-zinc-800 shadow-2xl shadow-black/50 md:rounded-3xl md:aspect-[21/9]">
          {Array.from({ length: n }).map((_, i) => (
            <div
              key={i}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                i === idx ? "z-[1] opacity-100" : "z-0 opacity-0"
              }`}
              aria-hidden={i !== idx}
            >
              <Image
                src={vitrineSlideSrc(i)}
                alt=""
                fill
                className="object-cover object-center"
                sizes="(max-width: 1280px) 100vw, 1280px"
                priority={i === 0}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
            </div>
          ))}

          <div className="absolute bottom-0 left-0 right-0 z-[2] flex flex-col gap-4 p-5 md:flex-row md:items-end md:justify-between md:p-8">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-[#d4af37]/90 md:text-xs">
                Collection vitrine
              </p>
              {slide?.title ? (
                <h2 className="mt-2 max-w-xl text-xl font-bold text-white md:text-3xl">
                  {slide.title}
                </h2>
              ) : (
                <h2 className="mt-2 max-w-xl text-xl font-bold text-white md:text-3xl">
                  Découvrez la sélection officielle
                </h2>
              )}
            </div>
            <TarajiCtaLink href={href} size="lg">
              Acheter
            </TarajiCtaLink>
          </div>

          <button
            type="button"
            onClick={() => go(-1)}
            className="absolute left-2 top-1/2 z-[3] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70 md:left-4 md:h-12 md:w-12"
            aria-label="Image précédente"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            className="absolute right-2 top-1/2 z-[3] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70 md:right-4 md:h-12 md:w-12"
            aria-label="Image suivante"
          >
            ›
          </button>

          <div className="absolute bottom-20 left-1/2 z-[3] flex -translate-x-1/2 gap-2 md:bottom-24">
            {Array.from({ length: n }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIdx(i)}
                className={`h-2 rounded-full transition-all ${
                  i === idx ? "w-8 bg-[#d4af37]" : "w-2 bg-white/40 hover:bg-white/60"
                }`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
