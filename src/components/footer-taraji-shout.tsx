"use client";

import { useEffect, useState } from "react";

const MESSAGES = [
  "TARAJI DAWLA",
  "ESPÉRANCE SPORTIVE DE TUNIS",
  "BLOOD & GOLD",
] as const;

/**
 * Bandeau typographique façon boutique club (fond nuit) + texte qui alterne
 * et couleurs rouge / or animées en CSS.
 */
export function FooterTarajiShout() {
  const [i, setI] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % MESSAGES.length), 4200);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative overflow-hidden border-b border-[#d4af37]/15 bg-gradient-to-b from-[#0c1018] via-[#0a0d1d] to-[#080b12] py-12 shadow-[inset_0_-1px_0_rgba(212,175,55,0.08)] md:py-16">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/35 to-transparent"
        aria-hidden
      />
      <div className="relative mx-auto max-w-7xl px-4 text-center">
        <p
          key={i}
          className="footer-taraji-line animate-fade-in font-sans text-[clamp(1.75rem,6vw,3.75rem)] font-black uppercase leading-none tracking-[-0.04em] md:tracking-[-0.06em]"
        >
          {MESSAGES[i]}
        </p>
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.35em] text-white/35 md:text-xs">
          Depuis 1919 — boutique officielle
        </p>
      </div>
    </div>
  );
}
