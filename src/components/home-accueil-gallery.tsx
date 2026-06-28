"use client";

import { useEffect, useState } from "react";
import { homeGalleryImageSrc } from "../lib/site-api";

type Props = {
  images: string[];
};

export function HomeAccueilGallery({ images }: Props) {
  const valid = [...new Set(images.map((s) => s.trim()).filter(Boolean))];
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const galleryKey = valid.join("|");
  useEffect(() => {
    const id = window.setTimeout(() => setActive(0), 0);
    return () => window.clearTimeout(id);
  }, [galleryKey]);

  useEffect(() => {
    if (paused || valid.length < 2) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % valid.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, [paused, valid.length]);

  function go(dir: number) {
    if (!valid.length) return;
    setActive((i) => (i + dir + valid.length) % valid.length);
  }

  if (!valid.length) return null;

  const mainSrc = homeGalleryImageSrc(valid[active] ?? "");

  return (
    <section
      className="relative w-full overflow-hidden border-b border-[#d4af37]/25 bg-zinc-950"
      aria-label="Galerie photos accueil"
    >
      <div
        className="relative w-full"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {mainSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mainSrc}
            alt=""
            className="block h-[100svh] min-h-[520px] w-full object-cover object-center transition-opacity duration-500"
            decoding="async"
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-20 bg-gradient-to-t from-zinc-950/90 to-transparent" />
        {valid.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/50 text-xl text-white backdrop-blur-sm transition hover:border-[#d4af37]/70 hover:bg-black/70"
              aria-label="Photo précédente"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/50 text-xl text-white backdrop-blur-sm transition hover:border-[#d4af37]/70 hover:bg-black/70"
              aria-label="Photo suivante"
            >
              ›
            </button>
            <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2">
              {valid.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActive(i)}
                  className={`h-1.5 rounded-full transition ${
                    i === active ? "w-8 bg-[#d4af37]" : "w-4 bg-white/50 hover:bg-white/80"
                  }`}
                  aria-label={`Aller à la photo ${i + 1}`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* Vignettes masquées sur demande client */}
    </section>
  );
}
