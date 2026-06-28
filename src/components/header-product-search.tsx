"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { productImageSrc } from "../lib/products-api";
import type { PublicProduct } from "../lib/products-api";
import { fetchProducts } from "../lib/products-api";

function norm(s: string): string {
  return s.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function matchesQuery(p: PublicProduct, q: string): boolean {
  if (!q) return false;
  const n = norm(q);
  if (norm(p.title).includes(n)) return true;
  if (norm(p.sku).includes(n)) return true;
  if (norm(p.pathSlug).includes(n.replace(/\s+/g, ""))) return true;
  return false;
}

export function HeaderProductSearch() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<PublicProduct[] | null>(null);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      if (products !== null) return;
      setLoading(true);
      try {
        setProducts(await fetchProducts());
      } catch {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [open, products]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  useEffect(() => {
    setOpen(false);
    setQuery("");
  }, [pathname]);

  const results = useMemo(() => {
    if (!products?.length || !query.trim()) return [];
    const q = query.trim();
    return products.filter((p) => matchesQuery(p, q)).slice(0, 8);
  }, [products, query]);

  const onToggle = useCallback(() => setOpen((o) => !o), []);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d4af37]/25 bg-black/30 text-[#e8d5a3] transition hover:border-[#d4af37]/50 hover:bg-[#d4af37]/10 sm:h-10 sm:w-10"
        title="Recherche produits"
      >
        <svg
          className="h-4 w-4 sm:h-[1.15rem] sm:w-[1.15rem]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </button>

      {open ? (
        <div
          className="absolute right-0 top-[calc(100%+0.5rem)] z-[80] w-[min(calc(100vw-1.5rem),22rem)] rounded-2xl border border-[#d4af37]/25 bg-[#0c0c0e] p-3 shadow-2xl shadow-black/80 md:w-80"
          role="dialog"
          aria-label="Recherche"
        >
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom, référence, lien…"
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#d4af37]/50 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/40"
            autoComplete="off"
          />
          <div className="mt-2 max-h-[min(60vh,20rem)] overflow-y-auto">
            {loading ? (
              <p className="px-1 py-4 text-center text-xs text-zinc-500">Chargement du catalogue…</p>
            ) : !query.trim() ? (
              <p className="px-1 py-3 text-xs text-zinc-500">Tapez pour chercher parmi les produits.</p>
            ) : results.length === 0 ? (
              <p className="px-1 py-3 text-xs text-zinc-500">Aucun résultat.</p>
            ) : (
              <ul className="space-y-1">
                {results.map((p) => {
                  const img = productImageSrc(p.imageUrl);
                  const href = `/p/${encodeURIComponent(p.pathSlug)}`;
                  const price = p.promoPrice != null && p.price != null && p.promoPrice < p.price ? p.promoPrice : p.price;
                  return (
                    <li key={p.sku}>
                      <Link
                        href={href}
                        onClick={() => setOpen(false)}
                        className="flex gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.06]"
                      >
                        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                          {img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={img} alt="" className="h-full w-full object-cover" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-100">
                            {p.title}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[#d4af37]">
                            {price.toFixed(2)} {p.currency}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
