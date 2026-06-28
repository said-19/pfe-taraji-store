"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isTarajiStoreExclusive, subCategoryLabelFr } from "../lib/catalog-labels";
import type { PublicProduct } from "../lib/products-api";
import { productImageSrc } from "../lib/products-api";
import { OutOfStockBadge } from "./product-card";

type Props = {
  title: string;
  subtitle?: ReactNode;
  products: PublicProduct[];
  variant?: "dark" | "light";
  /** Réduit le padding haut (ex. juste sous le défilé logo). */
  compactTop?: boolean;
  /** Réduit le padding bas (ex. juste avant le défilé logo). */
  compactBottom?: boolean;
  /**
   * Bandeau produits sous une bannière hero : style vitrine (ratio 4:5, coins carrés, flèches, points).
   */
  belowHero?: boolean;
};

export function HomeTarajiStrip({
  title,
  subtitle,
  products,
  variant = "dark",
  compactTop,
  compactBottom,
  belowHero,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [activeDot, setActiveDot] = useState(0);
  const [pageSlots, setPageSlots] = useState(1);

  const isDark = variant === "dark";

  const scrollBy = (dir: number) => {
    const el = scroller.current;
    if (!el) return;
    if (belowHero) {
      const card = el.querySelector<HTMLElement>("[data-banner-product-card]");
      const gap = 12;
      const step = card ? card.getBoundingClientRect().width + gap : Math.min(220, el.clientWidth * 0.42);
      el.scrollBy({ left: dir * step, behavior: "smooth" });
      return;
    }
    const w = Math.min(340, el.clientWidth * 0.85);
    el.scrollBy({ left: dir * w, behavior: "smooth" });
  };

  const vPad =
    belowHero
      ? "pt-2 pb-7 md:pb-9"
      : compactTop && compactBottom
        ? "py-5 md:py-6"
        : compactTop
          ? "pt-5 pb-12 md:pt-6 md:pb-16"
          : compactBottom
            ? "pt-12 md:pt-16 pb-5 md:pb-6"
            : "py-12 md:py-16";

  const visibleProducts = useMemo(() => {
    const time = (p: PublicProduct) => (p.createdAt ? new Date(p.createdAt).getTime() || 0 : 0);
    return [...products].sort((a, b) => time(b) - time(a));
  }, [products]);

  useEffect(() => {
    if (!belowHero) return;
    const el = scroller.current;
    if (!el) return;
    const sync = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 2) {
        setPageSlots(1);
        setActiveDot(0);
        return;
      }
      const approxPages = Math.ceil(el.scrollWidth / Math.max(1, el.clientWidth * 0.85));
      const n = Math.min(6, Math.max(2, approxPages));
      setPageSlots(n);
      const ratio = el.scrollLeft / max;
      setActiveDot(Math.min(n - 1, Math.round(ratio * (n - 1))));
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      ro.disconnect();
    };
  }, [belowHero, visibleProducts.length]);

  if (!products.length) return null;

  function scrollToDot(i: number) {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) return;
    const last = Math.max(1, pageSlots - 1);
    el.scrollTo({ left: (i / last) * max, behavior: "smooth" });
  }

  const sectionBg = belowHero
    ? isDark
      ? "border-b border-white/[0.06] bg-black text-white"
      : "border-b border-white/[0.06] bg-black text-white"
    : isDark
      ? "border-b border-white/[0.07] bg-black text-white shadow-[inset_0_1px_0_rgba(212,175,55,0.06)]"
      : "border-b border-white/[0.06] bg-black text-white";

  return (
    <section className={`relative overflow-hidden ${vPad} ${sectionBg}`}>
      {isDark && !belowHero ? (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-[#d4af37]/40 to-transparent"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-px bg-gradient-to-r from-transparent via-white/12 to-transparent"
            aria-hidden
          />
        </>
      ) : !isDark && !belowHero ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"
          aria-hidden
        />
      ) : null}
      <div className="relative mx-auto max-w-7xl px-4">
        {!belowHero ? (
          <div className="mb-10 flex flex-col items-start justify-between gap-6 md:mb-12 md:flex-row md:items-end">
            <div>
              <span
                className="inline-block h-1 w-12 rounded-full bg-gradient-to-r from-[#b91c1c] via-[#d4af37] to-[#9a7328]"
                aria-hidden
              />
              <h2 className="font-taraji-display mt-3 text-3xl uppercase tracking-wide md:text-4xl">{title}</h2>
              {subtitle != null && subtitle !== "" ? (
                <p className={`mt-1 text-sm ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>{subtitle}</p>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                className={`flex h-11 w-11 items-center justify-center rounded-full border text-lg backdrop-blur transition ${
                  isDark
                    ? "border-white/20 bg-black/30 text-white shadow-lg shadow-black/30 ring-1 ring-white/[0.04] hover:border-[#d4af37]/35 hover:bg-white/[0.08]"
                    : "border-white/20 bg-black/40 text-white shadow-md ring-1 ring-white/[0.06] hover:border-[#d4af37]/45"
                }`}
                aria-label="Voir les produits précédents"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                className={`flex h-11 w-11 items-center justify-center rounded-full border text-lg backdrop-blur transition ${
                  isDark
                    ? "border-white/20 bg-black/30 text-white shadow-lg shadow-black/30 ring-1 ring-white/[0.04] hover:border-[#d4af37]/35 hover:bg-white/[0.08]"
                    : "border-white/20 bg-black/40 text-white shadow-md ring-1 ring-white/[0.06] hover:border-[#d4af37]/45"
                }`}
                aria-label="Voir les produits suivants"
              >
                ›
              </button>
            </div>
          </div>
        ) : null}

        <div className={belowHero ? "relative" : undefined}>
          {belowHero ? (
            <>
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                className="absolute left-0 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-600/90 text-xl text-white shadow-lg transition hover:bg-zinc-500/95 sm:flex"
                aria-label="Produits précédents"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                className="absolute right-0 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-600/90 text-xl text-white shadow-lg transition hover:bg-zinc-500/95"
                aria-label="Produits suivants"
              >
                ›
              </button>
            </>
          ) : null}

          <div
            ref={scroller}
            className={
              belowHero
                ? "flex snap-x snap-mandatory gap-1.5 overflow-x-auto py-1 pl-11 pr-11 [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-2 sm:pl-12 sm:pr-12 [&::-webkit-scrollbar]:hidden"
                : "flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] md:gap-3 [&::-webkit-scrollbar]:hidden"
            }
          >
            {visibleProducts.map((p) => {
              const href = `/p/${encodeURIComponent(p.pathSlug)}`;
              const img = p.imageUrl ? productImageSrc(p.imageUrl) : "";
              const price = p.promoPrice ?? p.price;
              const hasPromo = p.promoPrice != null && p.price != null && p.promoPrice < p.price;
              const outOfStock = (p.stock ?? 0) <= 0;

              if (belowHero) {
                return (
                  <Link
                    key={p.sku}
                    href={href}
                    data-banner-product-card
                    className="group w-[clamp(10rem,42vw,12.5rem)] shrink-0 snap-start overflow-hidden rounded-none border border-white/[0.08] bg-zinc-900/40 shadow-lg shadow-black/30 ring-1 ring-white/[0.05] transition-opacity hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fde047]/80 lg:w-[clamp(8.75rem,15.4vw,12rem)]"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-none bg-zinc-900">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img}
                          alt=""
                          className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : null}
                      {outOfStock || p.isNew || hasPromo ? (
                        <div className="pointer-events-none absolute inset-x-2 top-2 z-[1] flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-wrap gap-1">
                            {outOfStock ? (
                              <OutOfStockBadge className="!rounded-sm !px-1.5 !py-0.5 !text-[9px]" />
                            ) : null}
                            {p.isNew ? (
                              <span className="rounded-sm bg-[#fde047] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-zinc-900">
                                Nouveau
                              </span>
                            ) : null}
                          </div>
                          {hasPromo ? (
                            <span className="shrink-0 rounded-sm bg-[#d4af37] px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-950">
                              Promo
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                      {isTarajiStoreExclusive(p.brand) ? (
                        <span className="absolute bottom-2 left-2 z-10 max-w-[calc(100%-1rem)] bg-black/80 px-2 py-1 text-[8px] font-bold uppercase leading-tight tracking-wider text-[#fde047]">
                          Exclusivité Taraji Store
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-1 bg-black px-2 pb-3 pt-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#fde047]">
                        {subCategoryLabelFr(p.subCategory)}
                      </p>
                      <p className="line-clamp-2 text-[13px] font-medium leading-snug text-white">{p.title}</p>
                      <p className="text-sm font-bold tabular-nums text-white">
                        {price.toFixed(2)} {p.currency ?? "TND"}
                      </p>
                    </div>
                  </Link>
                );
              }

              return (
                <Link
                  key={p.sku}
                  href={href}
                  className={`group w-[min(280px,78vw)] shrink-0 snap-start overflow-hidden rounded-none border transition duration-300 ${
                    isDark
                      ? "border-white/[0.08] bg-[#181114] shadow-xl shadow-black/50 ring-1 ring-white/[0.04] hover:border-[#d4af37]/35 hover:shadow-2xl hover:shadow-[#d4af37]/[0.07] hover:ring-[#d4af37]/15"
                      : "border-white/[0.08] bg-[#121212] shadow-lg shadow-black/40 ring-1 ring-white/[0.04] hover:border-[#d4af37]/35 hover:shadow-xl"
                  }`}
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-200">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img}
                        alt=""
                        className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.05]"
                      />
                    ) : null}
                    {outOfStock || p.isNew || hasPromo ? (
                      <div className="pointer-events-none absolute inset-x-2 top-2 z-[1] flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          {outOfStock ? <OutOfStockBadge /> : null}
                          {p.isNew ? (
                            <span className="rounded-md bg-[#fde047] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-900 shadow-md ring-1 ring-amber-200/80">
                              Nouveau
                            </span>
                          ) : null}
                        </div>
                        {hasPromo ? (
                          <span className="shrink-0 rounded-md bg-[#d4af37] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-950 shadow-md ring-1 ring-[#b45309]/30">
                            Promo
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    {isTarajiStoreExclusive(p.brand) ? (
                      <span className="absolute bottom-2 left-2 z-10 max-w-[calc(100%-1rem)] rounded-md bg-black/75 px-2 py-0.5 text-[8px] font-bold uppercase leading-tight tracking-wide text-[#d4af37] shadow backdrop-blur-sm">
                        Exclusivité Taraji Store
                      </span>
                    ) : null}
                  </div>
                  <div className="space-y-1 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#b91c1c]">
                      {subCategoryLabelFr(p.subCategory)}
                    </p>
                    <p
                      className={`line-clamp-2 text-sm font-medium leading-snug ${
                        isDark ? "text-white" : "text-white"
                      }`}
                    >
                      {p.title}
                    </p>
                    <p
                      className={`pt-1 text-sm font-semibold tabular-nums ${
                        isDark ? "text-white" : "text-white"
                      }`}
                    >
                      {price.toFixed(2)} {p.currency ?? "TND"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {belowHero ? (
          <div
            className="mt-5 flex justify-center gap-2 pb-1"
            role="tablist"
            aria-label="Pagination du carrousel"
          >
            {Array.from({ length: pageSlots }, (_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === activeDot}
                aria-label={`Page ${i + 1}`}
                onClick={() => scrollToDot(i)}
                className={`h-1.5 rounded-full transition ${
                  i === activeDot ? "w-6 bg-[#fde047]" : "w-1.5 bg-zinc-500/80 hover:bg-zinc-400"
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
