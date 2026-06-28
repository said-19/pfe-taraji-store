"use client";

import { useState } from "react";
import { useAuth } from "../contexts/auth-context";
import { useWishlist } from "../contexts/wishlist-context";

type Props = {
  sku: string;
  className?: string;
  /** Carte produit (fond sombre) vs fiche produit claire */
  surface?: "dark" | "light";
};

export function WishlistToggleButton({ sku, className = "", surface = "dark" }: Props) {
  const { user } = useAuth();
  const { hasSku, toggle, busySku } = useWishlist();
  const [err, setErr] = useState<string | null>(null);
  const on = hasSku(sku);
  const busy = busySku === sku.trim();

  const surfaceCls =
    surface === "light"
      ? "border-zinc-300 bg-white text-zinc-700 shadow-sm hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
      : "border-white/25 bg-black/55 text-white shadow-md backdrop-blur-sm hover:bg-black/70";

  if (user?.role === "ADMIN") {
    return null;
  }

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Retirer des favoris" : "Ajouter aux favoris"}
      disabled={busy}
      className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition hover:scale-[1.02] disabled:opacity-50 md:h-10 md:w-10 ${surfaceCls} ${className}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void (async () => {
          const r = await toggle(sku);
          if (!r.ok) {
            setErr(r.message);
            window.setTimeout(() => setErr(null), 5000);
          } else {
            setErr(null);
          }
        })();
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-5 w-5 ${
          on
            ? "fill-[#d4af37] text-[#d4af37]"
            : surface === "light"
              ? "fill-none stroke-current stroke-2 text-zinc-500 dark:text-zinc-400"
              : "fill-none stroke-current stroke-2 text-[#e8d5a3]"
        }`}
        aria-hidden
      >
        <path d="M12 21s-6.716-4.548-9-8.5C.5 8.5 2.5 4 7 4c2.1 0 3.5 1.1 5 3 1.5-1.9 2.9-3 5-3 4.5 0 6.5 4.5 4 8.5-2.284 3.952-9 8.5-9 8.5Z" />
      </svg>
      {err ? (
        <span
          className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 w-max max-w-[220px] -translate-x-1/2 rounded-lg bg-red-950 px-2 py-1 text-center text-[10px] font-medium text-red-100 shadow-lg"
          role="alert"
        >
          {err}
        </span>
      ) : null}
    </button>
  );
}
