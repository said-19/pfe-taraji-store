"use client";

import { homeGalleryImageSrc } from "../lib/site-api";

type Props = {
  images: string[];
  className?: string;
  variant?: "default" | "embedded" | "after-event";
};

export function HomeDownloadsMarquee({ images, className = "", variant = "default" }: Props) {
  const valid = [...new Set(images.map((s) => s.trim()).filter(Boolean))];
  if (valid.length === 0) return null;

  const slides = valid.map((u) => homeGalleryImageSrc(u)).filter(Boolean);
  if (slides.length === 0) return null;

  const doubled = [...slides, ...slides];
  const isAfterEvent = variant === "after-event";

  const shell = isAfterEvent
    ? "border-b border-[#d4af37]/15 bg-zinc-950 pb-10 pt-8 md:pb-14 md:pt-10"
    : variant === "embedded"
      ? "border-b border-white/[0.08] bg-black py-8 shadow-[inset_0_1px_0_rgba(212,175,55,0.07)] md:py-10"
      : "border-b border-zinc-800 bg-zinc-950 py-8 md:py-10";

  return (
    <section className={`relative overflow-hidden ${shell} ${className}`} aria-label="Galerie photos">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/40 to-transparent"
        aria-hidden
      />

      <div className={`est-gallery-marquee-wrap relative overflow-hidden ${isAfterEvent ? "pt-8 md:pt-10" : ""}`}>
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-zinc-950 to-transparent md:w-24"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-zinc-950 to-transparent md:w-24"
          aria-hidden
        />
        <div className="est-gallery-marquee-track flex gap-4 px-4 md:gap-5">
          {doubled.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className="group relative h-[42svh] min-h-[240px] w-[min(82vw,480px)] shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/60 ring-1 ring-[#d4af37]/0 transition duration-300 hover:border-[#d4af37]/35 hover:ring-[#d4af37]/25 md:h-[38svh] md:min-h-[280px] md:w-[min(72vw,520px)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                loading="lazy"
                decoding="async"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-80"
                aria-hidden
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
