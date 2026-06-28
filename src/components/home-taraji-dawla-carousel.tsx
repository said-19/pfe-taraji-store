"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const SLIDE_MS = 5200;

export function HomeTarajiDawlaCarousel() {
  const [i, setI] = useState(0);
  const n = 3;

  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % n), SLIDE_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="relative border-b border-zinc-800 bg-black">
      <div className="relative mx-auto max-w-7xl px-4 py-6 md:py-10">
        <div className="relative aspect-[21/9] min-h-[200px] w-full overflow-hidden rounded-2xl border border-zinc-800 md:rounded-3xl">
          <div
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === 0 ? "z-[1] opacity-100" : "z-0 opacity-0"
            }`}
          >
            <Image
              src="/images/taraji-dawla-banner.png"
              alt="Taraji Dawla"
              fill
              className="object-cover object-center"
              sizes="(max-width: 1280px) 100vw, 1280px"
              priority
            />
          </div>

          <div
            className={`absolute inset-0 flex items-center justify-center bg-gradient-to-br from-black via-zinc-950 to-[#1a0505] transition-opacity duration-700 ${
              i === 1 ? "z-[1] opacity-100" : "z-0 opacity-0"
            }`}
          >
            <div className="flex flex-col items-center gap-4 px-6 md:flex-row md:gap-10">
              <Image
                src="/images/logo-taraji-store.png"
                alt=""
                width={280}
                height={80}
                className="h-16 w-auto object-contain md:h-24"
              />
              <div className="text-center md:text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.5em] text-[#d4af37]/90 md:text-xs">
                  Taraji Store
                </p>
                <h2 className="mt-2 font-serif text-4xl font-bold uppercase tracking-tight text-[#f5e6a8] drop-shadow-lg md:text-6xl">
                  Taraji Dawla
                </h2>
              </div>
            </div>
          </div>

          <div
            className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-r from-[#7f1d1d] via-black to-[#713f12] transition-opacity duration-700 ${
              i === 2 ? "z-[1] opacity-100" : "z-0 opacity-0"
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-[0.4em] text-white/80">1919 — Blood &amp; Gold</p>
            <h2 className="mt-3 font-serif text-4xl font-bold uppercase text-white md:text-6xl">Taraji Dawla</h2>
            <p className="mt-2 max-w-md text-center text-sm text-white/85">
              Une Dawla, une passion — boutique officielle de l&apos;Espérance Sportive de Tunis.
            </p>
          </div>

          <div className="absolute bottom-4 left-1/2 z-[2] flex -translate-x-1/2 gap-2">
            {Array.from({ length: n }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Vue ${idx + 1}`}
                onClick={() => setI(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === i ? "w-8 bg-[#d4af37]" : "w-2 bg-white/35 hover:bg-white/55"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
