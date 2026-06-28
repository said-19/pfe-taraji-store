"use client";

import { useEffect, useState } from "react";
import { AppLink } from "./app-link";
import type { HomeHeroSlide } from "../lib/site-api";
import { tarajiCtaClass } from "../lib/taraji-cta";
import { homeGalleryImageSrc, homeHeroSlideHref } from "../lib/site-api";

function slideSrc(url: string): string {
  const u = url.trim();
  if (!u) return "";
  return homeGalleryImageSrc(u);
}

type Props = {
  slides: HomeHeroSlide[];
  /** Section accueil (remplace un bandeau produits) vs plein écran (rare). */
  variant?: "section" | "full";
  "aria-label"?: string;
};

function slideHeadline(s: HomeHeroSlide): string {
  const t = s.title?.trim();
  if (t) return t;
  const k = s.kicker?.trim();
  if (k) return k;
  return "Taraji Store";
}

export function HomeMarketingBanner({ slides, variant = "section", "aria-label": ariaLabel }: Props) {
  const valid = slides.filter((s) => s.imageUrl.trim());
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const key = valid.map((s) => s.id).join("|");
  useEffect(() => {
    const id = window.setTimeout(() => setActive(0), 0);
    return () => window.clearTimeout(id);
  }, [key]);

  useEffect(() => {
    if (paused || valid.length < 2) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % valid.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [paused, valid.length]);

  function go(dir: number) {
    if (valid.length < 2) return;
    setActive((i) => (i + dir + valid.length) % valid.length);
  }

  if (valid.length === 0) return null;

  const s = valid[active];
  const href = homeHeroSlideHref(s);
  const src = slideSrc(s.imageUrl);

  const isFull = variant === "full";
  const imgClass = isFull
    ? "block h-[100svh] min-h-[560px] w-full object-cover object-center transition-opacity duration-500"
    : "block h-[100svh] min-h-[520px] w-full object-cover object-center transition-opacity duration-500";
  const titleClass = isFull
    ? "max-w-[min(100%,52rem)] font-taraji-display text-3xl uppercase leading-[0.95] tracking-wide text-white sm:text-4xl md:text-5xl lg:text-6xl"
    : "max-w-[min(100%,48rem)] font-taraji-display text-2xl uppercase leading-[0.95] tracking-wide text-white sm:text-3xl md:text-4xl lg:text-5xl";

  return (
    <section
      className="relative w-full overflow-hidden border-b border-[#d4af37]/20 bg-zinc-950"
      aria-label={ariaLabel ?? "Bannière promotionnelle"}
    >
      <div
        className="relative w-full"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className={imgClass} decoding="async" />
        ) : null}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/25" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-20 bg-gradient-to-t from-zinc-950/90 to-transparent md:h-24" />

        <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center px-4 py-8 text-center sm:px-8">
          {s.title?.trim() && s.kicker?.trim() ? (
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.35em] text-[#d4af37] drop-shadow sm:text-[11px]">
              {s.kicker.trim()}
            </p>
          ) : null}
          <h2
            className={`${titleClass} drop-shadow-[0_2px_24px_rgba(0,0,0,0.85)]`}
            style={{ textShadow: "0 2px 12px rgba(0,0,0,0.9)" }}
          >
            {slideHeadline(s)}
          </h2>
          <AppLink
            href={href}
            className={`mt-5 sm:mt-6 ${tarajiCtaClass("md")}`}
          >
            {s.buttonLabel.trim() || "Découvrir"}
            <span aria-hidden className="text-lg leading-none">
              →
            </span>
          </AppLink>
        </div>

        {valid.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/50 text-lg text-white backdrop-blur-sm transition hover:border-[#d4af37]/70 hover:bg-black/70 sm:left-3 sm:h-10 sm:w-10 sm:text-xl"
              aria-label="Diapositive précédente"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/50 text-lg text-white backdrop-blur-sm transition hover:border-[#d4af37]/70 hover:bg-black/70 sm:right-3 sm:h-10 sm:w-10 sm:text-xl"
              aria-label="Diapositive suivante"
            >
              ›
            </button>
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2 sm:bottom-4">
              {valid.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActive(i)}
                  className={`h-1.5 rounded-full transition ${
                    i === active ? "w-7 bg-[#d4af37]" : "w-3.5 bg-white/50 hover:bg-white/80"
                  }`}
                  aria-label={`Diapositive ${i + 1}`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
