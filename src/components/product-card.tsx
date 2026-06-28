"use client";

import Image from "next/image";
import Link from "next/link";
import { isTarajiStoreExclusive, subCategoryLabelFr } from "../lib/catalog-labels";
import { productImageSrc } from "../lib/products-api";
import { WishlistToggleButton } from "./wishlist-toggle-button";

/** Sous-ensemble des champs catalogue suffisant pour la carte (ex. PublicProduct). */
export type ProductCardProduct = {
  sku: string;
  title: string;
  pathSlug: string;
  price: number;
  currency?: string;
  imageUrl?: string;
  promoPrice?: number;
  subCategory?: string;
  isNew?: boolean;
  isFeatured?: boolean;
  brand?: string;
  stock?: number;
};

export function OutOfStockBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`rounded-full bg-zinc-900/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-lg ring-1 ring-white/20 backdrop-blur-sm dark:bg-zinc-950/95 ${className}`}
    >
      Rupture de stock
    </span>
  );
}

type Props = {
  product: ProductCardProduct;
  /** Variante visuelle : grille catalogue vs. suggestions compactes */
  variant?: "default" | "compact";
};

export default function ProductCard({ product, variant = "default" }: Props) {
  const href = `/p/${encodeURIComponent(product.pathSlug)}`;
  const img = product.imageUrl ? productImageSrc(product.imageUrl) : "";
  const displayPrice = product.promoPrice ?? product.price;
  const hasPromo =
    product.promoPrice != null && product.promoPrice < product.price;
  const compact = variant === "compact";
  const exclusive = isTarajiStoreExclusive(product.brand);
  const outOfStock = (product.stock ?? 0) <= 0;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-none border border-zinc-200/80 bg-white/90 shadow-sm backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:border-[#d4af37]/40 hover:shadow-xl hover:shadow-black/5 dark:border-zinc-700/80 dark:bg-zinc-900/60 dark:hover:border-[#d4af37]/35 dark:hover:shadow-black/40">
      <WishlistToggleButton
        sku={product.sku}
        surface="dark"
        className={`!absolute z-20 md:h-9 md:w-9 ${compact ? "right-1.5 top-1.5" : "right-2 top-2"}`}
      />
      <Link href={href} className="flex min-h-0 flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] focus-visible:ring-offset-2">
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br from-[#d4af37]/[0.03] via-transparent to-transparent opacity-0 transition duration-300 group-hover:opacity-100`}
        aria-hidden
      />

      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-none bg-zinc-100 dark:bg-zinc-800/80">
        {outOfStock || product.isNew || hasPromo || (product.isFeatured && !product.isNew) ? (
          <div className="pointer-events-none absolute left-2 top-2 z-10 flex max-w-[calc(100%-3.25rem)] flex-col items-start gap-1 sm:left-3 sm:top-3 sm:max-w-[calc(100%-3.5rem)]">
            {outOfStock ? <OutOfStockBadge /> : null}
            {product.isNew ? (
              <span className="rounded-full bg-[#fde047] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-900 shadow-lg ring-1 ring-amber-200/90">
                Nouveau
              </span>
            ) : null}
            {product.isFeatured && !product.isNew ? (
              <span className="rounded-full border border-white/20 bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#d4af37] backdrop-blur-sm">
                Coup de cœur
              </span>
            ) : null}
            {hasPromo ? (
              <span className="shrink-0 rounded-full bg-[#d4af37] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-950 shadow-lg ring-1 ring-[#b45309]/35">
                Promo
              </span>
            ) : null}
          </div>
        ) : null}

        {img ? (
          <Image
            src={img}
            alt={product.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            unoptimized
            className="!h-full !w-full min-h-full min-w-full object-cover object-top transition duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-zinc-400">
            Pas d’image
          </div>
        )}
        {exclusive ? (
          <span className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)] rounded-md bg-black/75 px-2 py-1 text-[9px] font-bold uppercase leading-tight tracking-wide text-[#d4af37] shadow-md backdrop-blur-sm">
            Exclusivité Taraji Store
          </span>
        ) : null}
      </div>

      <div className={`relative flex flex-1 flex-col ${compact ? "gap-0.5 p-3" : "gap-1 p-4"}`}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
          {subCategoryLabelFr(product.subCategory)}
        </p>
        <p
          className={`line-clamp-2 font-semibold leading-snug text-zinc-900 dark:text-zinc-100 ${
            compact ? "text-xs" : "text-sm md:text-[0.95rem]"
          }`}
        >
          {product.title}
        </p>
        <div className="flex items-end justify-between gap-2 pt-2">
          <p className="text-base font-bold tabular-nums text-zinc-900 dark:text-white">
            {hasPromo ? (
              <>
                <span className="text-[#b91c1c] dark:text-red-400">
                  {displayPrice.toFixed(2)}
                </span>{" "}
                <span className="text-xs font-medium text-zinc-400 line-through">
                  {product.price.toFixed(2)}
                </span>
              </>
            ) : (
              <span className="text-[#0a0a0b] dark:text-white">
                {displayPrice.toFixed(2)}
              </span>
            )}{" "}
            <span className="text-xs font-semibold text-zinc-500">
              {product.currency ?? "TND"}
            </span>
          </p>
          <span className="rounded-full bg-zinc-900 px-2.5 py-1 text-[10px] font-semibold text-[#d4af37] opacity-0 transition group-hover:opacity-100 dark:bg-[#d4af37] dark:text-black">
            Voir
          </span>
        </div>
      </div>
    </Link>
    </div>
  );
}
