"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useAuth } from "../contexts/auth-context";
import { cartLineKey, useCart } from "../contexts/cart-context";
import {
  catalogueHrefMain,
  catalogueHrefSub,
  isTarajiStoreExclusive,
  mainCategoryLabelFr,
  subCategoryLabelFr,
} from "../lib/catalog-labels";
import { collectionPathSegmentFromName } from "../lib/collection-url";
import { colorNameToCss, formatColorLabel } from "../lib/color-map";
import { resolveGalleryActiveIndex } from "../lib/product-gallery-by-color";
import { getApiBaseUrl } from "../lib/api";
import {
  catalogPlayerOptions,
  FLOCAGE_SUPPLEMENT_TND,
  isFlocageOfferedToClient,
  isJerseyFlocageGold,
  resolve3dImageIndex,
  flocageNumberDigitChars,
  FLOCAGE_NUMBER_IMAGE_BASE,
  FLOCAGE_NUMBER_IMG_FILTER_GOLD,
  FLOCAGE_NUMBER_IMG_FILTER_STANDARD,
  FLOCAGE_PREVIEW_GOLD_HEX,
  FLOCAGE_PREVIEW_STANDARD_HEX,
} from "../lib/jersey-flocage";
import { productImageSrc, type PublicProduct } from "../lib/products-api";
import { tarajiCtaClass } from "../lib/taraji-cta";
import ProductCard, { OutOfStockBadge } from "./product-card";
import type { ProductCardProduct } from "./product-card";
import { JerseyFlocagePanel } from "./jersey-flocage-panel";
import { WishlistToggleButton } from "./wishlist-toggle-button";

function formatTagDisplay(tag: string): string {
  return tag.replace(/-/g, " ");
}

function ChevronAccordion({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-5 w-5 shrink-0 text-zinc-500 transition-transform duration-200 dark:text-zinc-400 ${
        open ? "rotate-180" : ""
      }`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ProductDetailAccordion({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen ?? false);
  const panelId = useId();
  return (
    <div className="border-b border-zinc-200 dark:border-zinc-700">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 py-4 text-left transition hover:opacity-90"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-zinc-900 dark:text-zinc-100">
          {title}
        </span>
        <ChevronAccordion open={open} />
      </button>
      <div
        id={panelId}
        role="region"
        className={open ? "pb-5" : "hidden"}
        aria-hidden={!open}
      >
        <div className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{children}</div>
      </div>
    </div>
  );
}

type Props = {
  product: PublicProduct;
  relatedProducts: PublicProduct[];
};

export function ProductDetail({ product, relatedProducts }: Props) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const outOfStock = (product.stock ?? 0) <= 0;
  const { addLine, lines, subtotal, removeLine, ready: cartReady } = useCart();
  const [cartToast, setCartToast] = useState(false);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const { allImages, idx3d } = useMemo(() => {
    const main = productImageSrc(product.imageUrl);
    const rest = (product.imageGalleryUrls ?? [])
      .map((u) => productImageSrc(u))
      .filter(Boolean);
    const list: string[] = [];
    if (main) list.push(main);
    for (const u of rest) {
      if (!list.includes(u)) list.push(u);
    }
    const flocRaw = product.flocageImageUrl?.trim();
    if (flocRaw) {
      const fl = productImageSrc(flocRaw);
      if (fl && !list.includes(fl)) list.push(fl);
    }
    const i3 = resolve3dImageIndex(product, productImageSrc, list);
    return { allImages: list, idx3d: i3 };
  }, [product.imageUrl, product.imageGalleryUrls, product.sku, product.flocageImageUrl]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string | null>(
    product.sizes?.[0] ?? null,
  );
  const colorList = useMemo(() => {
    const raw = product.colors;
    if (!Array.isArray(raw)) return [] as string[];
    return raw.map((c) => String(c).trim()).filter(Boolean);
  }, [product.colors]);

  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  useEffect(() => {
    setSelectedColor(colorList[0] ?? null);
  }, [product.sku, colorList]);

  /** Couleur du catalogue alignée sur `colorList` (évite un state obsolète au changement de SKU). */
  const galleryColor = useMemo(() => {
    if (!colorList.length) return null;
    if (selectedColor != null && colorList.includes(selectedColor)) return selectedColor;
    return colorList[0] ?? null;
  }, [selectedColor, colorList]);
  const [lightbox, setLightbox] = useState(false);
  const galleryAnchorRef = useRef<HTMLDivElement>(null);

  const showFlocage = isFlocageOfferedToClient(product);
  const goldFloc = isJerseyFlocageGold(product);
  const playerOptions = useMemo(
    () => catalogPlayerOptions(product.players),
    [product.players],
  );
  const [flocageMode, setFlocageMode] = useState<"player" | "custom" | null>(null);
  const [flocagePlayerKey, setFlocagePlayerKey] = useState("");
  const [flocageCustomName, setFlocageCustomName] = useState("");
  const [flocageCustomNumber, setFlocageCustomNumber] = useState("");

  useEffect(() => {
    setFlocageMode(null);
    setFlocagePlayerKey("");
    setFlocageCustomName("");
    setFlocageCustomNumber("");
  }, [product.sku]);

  const flocageImageSrc = useMemo(() => {
    const raw = product.flocageImageUrl?.trim();
    return raw ? productImageSrc(raw) : "";
  }, [product.flocageImageUrl]);

  useEffect(() => {
    if (flocageMode) {
      const configuredIdx = flocageImageSrc
        ? allImages.findIndex((x) => x === flocageImageSrc)
        : -1;
      const previewIdx =
        configuredIdx >= 0
          ? configuredIdx
          : idx3d >= 0
            ? idx3d
            : resolveGalleryActiveIndex(
                allImages,
                galleryColor,
                product.imagesByColor,
                productImageSrc,
              );
      setActiveIdx((prev) => (prev === previewIdx ? prev : previewIdx));
      return;
    }
    const next = resolveGalleryActiveIndex(
      allImages,
      galleryColor,
      product.imagesByColor,
      productImageSrc,
    );
    setActiveIdx((prev) => (prev === next ? prev : next));
  }, [
    flocageMode,
    idx3d,
    allImages,
    galleryColor,
    product.imagesByColor,
    product.sku,
    flocageImageSrc,
  ]);

  /** Mobile : éviter que le clavier / le scroll fasse perdre la galerie de vue à la personnalisation. */
  useEffect(() => {
    if (!flocageMode || typeof window === "undefined") return;
    const id = window.requestAnimationFrame(() => {
      galleryAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [flocageMode]);

  useEffect(() => {
    const base = getApiBaseUrl();
    const enc = encodeURIComponent(product.sku);
    void fetch(`${base}/products/sku/${enc}/view`, { method: "POST" }).catch(() => {});
  }, [product.sku]);

  const activeSrc = allImages[activeIdx] ?? "";
  const unitPrice = product.promoPrice ?? product.price;

  const flocageDisplayName =
    flocageMode === "player" && flocagePlayerKey
      ? playerOptions.find((o) => o.key === flocagePlayerKey)?.name ?? ""
      : flocageCustomName.trim();
  const flocageDisplayNumber =
    flocageMode === "player" && flocagePlayerKey
      ? playerOptions.find((o) => o.key === flocagePlayerKey)?.number ?? ""
      : flocageCustomNumber.trim();
  const flocNum = Number.parseInt(flocageDisplayNumber, 10);
  const flocageReady =
    !!flocageMode &&
    flocageDisplayName.length > 0 &&
    flocageDisplayNumber.length > 0 &&
    Number.isFinite(flocNum) &&
    flocNum >= 1 &&
    flocNum <= 99;
  const flocageLine =
    flocageReady && flocageMode
      ? {
          mode: flocageMode,
          name: flocageDisplayName,
          number: String(Number.parseInt(flocageDisplayNumber, 10)),
        }
      : undefined;
  const unitPriceWithFloc =
    flocageLine != null
      ? Math.round((unitPrice + FLOCAGE_SUPPLEMENT_TND) * 100) / 100
      : unitPrice;
  const showFlocageOverlay =
    showFlocage &&
    activeIdx >= 0 &&
    flocageMode != null &&
    (flocageDisplayName.length > 0 || flocageDisplayNumber.length > 0);

  const flocageNumberDigits = useMemo(
    () => flocageNumberDigitChars(flocageDisplayNumber),
    [flocageDisplayNumber],
  );

  /** Typo dos maillot : nom large et lisible ; numéros = PNG `assets/flocage-numbers`. */
  const flocageOverlayType = useMemo(() => {
    const len = flocageDisplayName.length;
    const trackEm =
      len <= 5
        ? 0.48
        : len <= 8
          ? 0.42
          : len <= 11
            ? 0.34
            : len <= 14
              ? 0.28
              : len <= 18
                ? 0.22
                : len <= 22
                  ? 0.17
                  : 0.12;
    let nameMin = "1.02rem";
    let namePref = "4.25vmin";
    let nameMax = "1.78rem";
    if (len > 24) {
      nameMin = "0.84rem";
      namePref = "3.05vmin";
      nameMax = "1.32rem";
    } else if (len > 18) {
      nameMin = "0.92rem";
      namePref = "3.55vmin";
      nameMax = "1.45rem";
    } else if (len > 14) {
      nameMin = "0.98rem";
      namePref = "3.85vmin";
      nameMax = "1.58rem";
    }
    /** min(vmin, vw) : mobile portrait sans débordement. */
    const nameFontSize = `clamp(${nameMin}, min(${namePref}, calc(0.45rem + 4.1vw)), ${nameMax})`;
    const numberImgHeight =
      "clamp(3.6rem, min(21vmin, 17vw), 11rem)";
    return { trackEm, nameFontSize, numberImgHeight };
  }, [flocageDisplayName, flocageDisplayNumber]);

  const flocInkShadow = goldFloc
    ? `0 2px 3px rgba(0,0,0,0.65), 0 1px 0 rgba(0,0,0,0.4), 0 3px 18px ${FLOCAGE_PREVIEW_GOLD_HEX}33`
    : `0 2px 0 rgba(255,255,255,0.45), 0 2px 5px rgba(0,0,0,0.55), 0 4px 16px rgba(0,0,0,0.38), 0 0 1px ${FLOCAGE_PREVIEW_STANDARD_HEX}55`;

  const goPrev = useCallback(() => {
    if (!allImages.length) return;
    setActiveIdx((i) => (i <= 0 ? allImages.length - 1 : i - 1));
  }, [allImages.length]);

  const goNext = useCallback(() => {
    if (!allImages.length) return;
    setActiveIdx((i) => (i >= allImages.length - 1 ? 0 : i + 1));
  }, [allImages.length]);

  const mainLabel = mainCategoryLabelFr(product.mainCategory);
  const subLabel = subCategoryLabelFr(product.subCategory);
  const showExclusiveBadge = isTarajiStoreExclusive(product.brand);
  const collectionSeg = product.collection?.name?.trim()
    ? collectionPathSegmentFromName(product.collection.name)
    : "";

  return (
    <div className="min-h-[calc(100vh-6rem)] bg-[var(--background)] pb-20 pt-4 text-zinc-900 md:pt-8 dark:text-zinc-100">
      <div className="mx-auto max-w-7xl px-4">
        <nav
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400"
          aria-label="Fil d'Ariane"
        >
          <Link href="/" className="transition hover:text-[#d4af37]">
            Accueil
          </Link>
          <span className="text-zinc-300 dark:text-zinc-600" aria-hidden>
            /
          </span>
          <Link
            href={catalogueHrefMain(product.mainCategory)}
            className="transition hover:text-[#d4af37]"
          >
            {mainLabel}
          </Link>
          <span className="text-zinc-300 dark:text-zinc-600" aria-hidden>
            /
          </span>
          <Link
            href={catalogueHrefSub(product.mainCategory, product.subCategory)}
            className="max-w-[min(100%,14rem)] truncate text-zinc-800 dark:text-zinc-200 md:max-w-none"
          >
            {subLabel}
          </Link>
        </nav>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Galerie */}
          <div ref={galleryAnchorRef} className="flex scroll-mt-4 flex-col gap-4 lg:col-span-7">
            <div className="flex min-w-0 flex-row gap-3">
              {/*
                Vignettes à gauche, visuel principal à droite (desktop et mobile).
              */}
              <div className="flex w-[4.75rem] shrink-0 flex-col gap-2 overflow-y-auto overflow-x-hidden pb-1 max-h-[min(52vh,420px)] sm:max-h-[min(60vh,520px)] lg:w-20 lg:max-h-[min(72svh,640px)]">
                {allImages.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`relative h-16 w-14 shrink-0 overflow-hidden rounded-none border-2 bg-white shadow-sm transition dark:bg-zinc-900 lg:h-[4.25rem] lg:w-full ${
                      i === activeIdx
                        ? "border-[#2563eb] ring-2 ring-[#2563eb]/25"
                        : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-700"
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover object-center" />
                  </button>
                ))}
              </div>

              <div className="relative min-w-0 flex-1 basis-0">
                <div className="@container group relative aspect-[4/5] max-h-[min(640px,72svh)] w-full min-w-0 overflow-hidden rounded-none border border-zinc-200/90 bg-zinc-100 shadow-lg ring-1 ring-black/[0.04] dark:border-zinc-600 dark:bg-zinc-800/80 dark:shadow-black/40">
                  {showExclusiveBadge ? (
                    <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[min(calc(100%-1.5rem),16rem)] sm:left-4 sm:top-4">
                      <p className="rounded-md border border-[#d4af37]/45 bg-black/70 px-3 py-2 text-center text-[9px] font-extrabold uppercase leading-snug tracking-[0.18em] text-[#e8d48b] shadow-lg backdrop-blur-sm sm:text-[10px] sm:tracking-[0.22em]">
                        Exclusivité
                        <span className="mt-0.5 block tracking-[0.12em] text-[#d4af37]">Taraji Store</span>
                      </p>
                    </div>
                  ) : null}
                  {activeSrc ? (
                    <button
                      type="button"
                      onClick={() => setLightbox(true)}
                      className="relative block h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                    >
                      <img
                        src={activeSrc}
                        alt=""
                        className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.02]"
                      />
                      {showFlocageOverlay ? (
                        <div
                          className="pointer-events-none absolute inset-0 box-border flex w-full max-w-full -translate-y-[min(4%,1.25rem)] flex-col items-center justify-start gap-2.5 px-[4%] pb-[8%] pt-[11%] sm:-translate-y-[min(3%,1rem)] sm:gap-4 sm:px-[3%] sm:pb-[10%] sm:pt-[12%]"
                          aria-hidden
                        >
                          {flocageDisplayName ? (
                            <p
                              className={`font-taraji-display mx-auto min-w-0 max-w-full break-words px-0.5 text-center uppercase leading-[0.92] [text-wrap:balance] sm:max-w-[min(96%,36rem)] sm:leading-[0.9] ${
                                flocageDisplayName.length > 16
                                  ? "whitespace-normal max-sm:px-1"
                                  : "whitespace-nowrap max-sm:whitespace-normal"
                              }`}
                              style={{
                                fontSize: flocageOverlayType.nameFontSize,
                                letterSpacing: `${flocageOverlayType.trackEm}em`,
                                textShadow: flocInkShadow,
                                color: goldFloc
                                  ? FLOCAGE_PREVIEW_GOLD_HEX
                                  : FLOCAGE_PREVIEW_STANDARD_HEX,
                              }}
                            >
                              {flocageDisplayName}
                            </p>
                          ) : null}
                          {flocageNumberDigits.length > 0 ? (
                            <div className="flex w-full max-w-[min(98%,30rem)] shrink-0 items-end justify-center gap-2 px-0.5 sm:gap-4">
                              {flocageNumberDigits.map((ch, i) => (
                                <img
                                  key={`floc-num-${i}-${ch}`}
                                  src={`${FLOCAGE_NUMBER_IMAGE_BASE}/${ch}.png`}
                                  alt=""
                                  draggable={false}
                                  className="w-auto shrink-0 object-contain object-bottom"
                                  style={{
                                    height: flocageOverlayType.numberImgHeight,
                                    filter: goldFloc
                                      ? FLOCAGE_NUMBER_IMG_FILTER_GOLD
                                      : FLOCAGE_NUMBER_IMG_FILTER_STANDARD,
                                  }}
                                />
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </button>
                  ) : null}
                  {allImages.length > 1 ? (
                    <>
                      <button
                        type="button"
                        aria-label="Image précédente"
                        onClick={goPrev}
                        className="absolute left-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#1e3a5f] text-xl font-bold leading-none text-white shadow-md transition hover:bg-[#163056] sm:left-4 sm:h-12 sm:w-12"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        aria-label="Image suivante"
                        onClick={goNext}
                        className="absolute right-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#1e3a5f] text-xl font-bold leading-none text-white shadow-md transition hover:bg-[#163056] sm:right-4 sm:h-12 sm:w-12"
                      >
                        ›
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Infos + achat */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="rounded-3xl border border-zinc-200/80 bg-[var(--surface)] p-6 shadow-xl shadow-zinc-900/5 dark:border-zinc-700/80 dark:bg-zinc-900/40 dark:shadow-black/30 md:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  {outOfStock ? <OutOfStockBadge /> : null}
                  {product.isNew ? (
                    <span className="rounded-full bg-[#b91c1c] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      Nouveau
                    </span>
                  ) : null}
                  {product.isFeatured ? (
                    <span className="rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#b8943f] dark:text-[#d4af37]">
                      Coup de cœur
                    </span>
                  ) : null}
                </div>
                {product.brand?.trim() ? (
                  <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
                    Marque —{" "}
                    <span className="font-semibold text-zinc-900 dark:text-white">{product.brand}</span>
                  </p>
                ) : null}
                {product.tags?.length ? (
                  <div className="mt-3 flex flex-wrap gap-2" aria-label="Tags">
                    {product.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-zinc-200/90 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600 dark:border-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300"
                      >
                        {formatTagDisplay(t)}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 dark:text-zinc-400">
                  {subCategoryLabelFr(product.subCategory)}
                </p>
                <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight md:text-3xl lg:text-[2rem]">
                  {product.title}
                </h1>

                <div className="mt-6 flex flex-wrap items-baseline gap-3 border-b border-zinc-200 pb-6 dark:border-zinc-700">
                  {product.promoPrice != null && product.promoPrice < product.price ? (
                    <>
                      <span className="text-3xl font-bold tabular-nums text-[#b91c1c] dark:text-red-400">
                        {product.promoPrice.toFixed(2)}{" "}
                        <span className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">
                          {product.currency}
                        </span>
                      </span>
                      <span className="text-lg text-zinc-400 line-through">
                        {product.price.toFixed(2)} {product.currency}
                      </span>
                      {product.promoLabel ? (
                        <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-200">
                          {product.promoLabel}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-3xl font-bold tabular-nums">
                      {product.price.toFixed(2)}{" "}
                      <span className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">
                        {product.currency}
                      </span>
                    </span>
                  )}
                </div>

                <p className="mt-4 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                  {product.stock > 0 ? (
                    <>
                      <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                      <span className="font-semibold text-zinc-900 dark:text-white">En stock</span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex h-2 w-2 rounded-full bg-zinc-400" aria-hidden />
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">Rupture de stock</span>
                    </>
                  )}
                </p>

                {product.sizes?.length ? (
                  <div className="mt-6">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      Taille
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.sizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSelectedSize(s)}
                          className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                            selectedSize === s
                              ? "border-[#d4af37] bg-[#d4af37]/10 text-zinc-900 ring-2 ring-[#d4af37]/30 dark:text-white"
                              : "border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-300 dark:border-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-200"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {colorList.length ? (
                  <div className="mt-6">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      Couleur
                    </span>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {colorList.map((c) => {
                        const sel = galleryColor === c;
                        const fill = colorNameToCss(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            title={formatColorLabel(c)}
                            onClick={() => setSelectedColor(c)}
                            className={`relative flex h-11 w-11 items-center justify-center rounded-full transition ${
                              sel
                                ? "ring-2 ring-[#d4af37] ring-offset-2 ring-offset-white dark:ring-offset-zinc-900"
                                : "ring-2 ring-zinc-200 dark:ring-zinc-600"
                            }`}
                          >
                            <span
                              className="block h-8 w-8 rounded-full border border-black/10 shadow-inner"
                              style={{ background: fill }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {showFlocage ? (
                  <JerseyFlocagePanel
                    goldInk={goldFloc}
                    playerOptions={playerOptions}
                    mode={flocageMode}
                    onModeChange={(m) => {
                      setFlocageMode(m);
                      if (!m) {
                        setFlocagePlayerKey("");
                        setFlocageCustomName("");
                        setFlocageCustomNumber("");
                        setActiveIdx(0);
                      }
                    }}
                    selectedPlayerKey={flocagePlayerKey}
                    onPlayerKey={setFlocagePlayerKey}
                    customName={flocageCustomName}
                    customNumber={flocageCustomNumber}
                    onCustomName={setFlocageCustomName}
                    onCustomNumber={setFlocageCustomNumber}
                  />
                ) : null}

                <div className="mt-8 flex gap-3">
                  {isAdmin ? (
                    <p className="flex min-h-[56px] flex-1 items-center rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-center text-sm text-zinc-700 dark:border-zinc-600 dark:bg-zinc-900/40 dark:text-zinc-300">
                      Espace administration : le panier et les commandes boutique ne sont pas disponibles pour ce compte.
                    </p>
                  ) : (
                    <>
                      <WishlistToggleButton
                        sku={product.sku}
                        surface="light"
                        className="!h-14 !w-14 shrink-0 rounded-2xl"
                      />
                      <button
                        type="button"
                        disabled={!cartReady || outOfStock}
                        onClick={() => {
                          if (!cartReady || outOfStock) {
                            return;
                          }
                          if (showFlocage && flocageMode && !flocageReady) {
                            window.alert(
                              "Renseignez le flocage (joueur ou nom et numéro) ou choisissez « Sans personnalisation ».",
                            );
                            return;
                          }
                          addLine({
                            sku: product.sku,
                            title: product.title,
                            unitPrice: unitPriceWithFloc,
                            pathSlug: product.pathSlug,
                            imageUrl: product.imageUrl,
                            size: selectedSize ?? undefined,
                            color: galleryColor ?? undefined,
                            flocage: flocageLine,
                          });
                          setLastAddedKey(
                            cartLineKey({
                              sku: product.sku,
                              size: selectedSize ?? undefined,
                              color: galleryColor ?? undefined,
                              flocage: flocageLine,
                            }),
                          );
                          setCartToast(true);
                        }}
                        className={`flex min-h-[56px] flex-1 ${tarajiCtaClass("lg", {
                          className: `active:scale-[0.99] ${!cartReady || outOfStock ? "cursor-not-allowed opacity-50" : ""}`,
                        })}`}
                      >
                        {outOfStock
                          ? "Rupture de stock"
                          : cartReady
                            ? "Ajouter au panier"
                            : "Préparation du panier…"}
                      </button>
                    </>
                  )}
                </div>
                {!isAdmin && cartToast ? (
                  <div className="fixed bottom-4 left-3 right-3 z-[97] md:left-auto md:right-4 md:w-[360px]">
                    <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-zinc-500">Panier</p>
                        <button
                          type="button"
                          onClick={() => setCartToast(false)}
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                          aria-label="Fermer"
                        >
                          ✕
                        </button>
                      </div>
                      {lines
                        .filter((l) => (lastAddedKey ? cartLineKey(l) === lastAddedKey : true))
                        .slice(0, 1)
                        .map((l) => {
                          const img = l.imageUrl ? productImageSrc(l.imageUrl) : "";
                          return (
                            <div key={cartLineKey(l)} className="rounded-xl border border-zinc-200 p-2 dark:border-zinc-700">
                              <div className="flex gap-3">
                                {img ? (
                                  <img src={img} alt="" className="h-16 w-14 rounded-md object-cover" />
                                ) : null}
                                <div className="min-w-0 flex-1">
                                  <p className="line-clamp-2 text-sm font-semibold text-zinc-900 dark:text-white">
                                    {l.title}
                                  </p>
                                  <p className="mt-1 text-sm font-bold">{l.unitPrice.toFixed(2)} TND</p>
                                  <button
                                    type="button"
                                    onClick={() => removeLine(l.sku, l.size, l.color, l.flocage)}
                                    className="mt-2 text-xs font-semibold uppercase tracking-wide text-zinc-700 hover:underline dark:text-zinc-300"
                                  >
                                    Retirer
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      <p className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">
                        Sous-total: {subtotal.toFixed(2)} TND
                      </p>
                      <div className="mt-3 grid gap-2">
                        <Link
                          href="/commande"
                          onClick={() => setCartToast(false)}
                          className="inline-flex justify-center rounded-md bg-zinc-100 px-4 py-2 text-sm font-bold text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-100"
                        >
                          Passer au paiement
                        </Link>
                        <Link
                          href="/panier"
                          onClick={() => setCartToast(false)}
                          className="inline-flex justify-center rounded-md bg-zinc-200 px-4 py-2 text-sm font-bold text-black hover:bg-zinc-300 dark:bg-zinc-200"
                        >
                          Continuer mes achats
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <section className="mt-12 lg:mt-16" aria-label="Détails du produit">
          <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-200/80 bg-[var(--surface)] px-1 sm:px-2 dark:border-zinc-700/80 dark:bg-zinc-900/25">
            <ProductDetailAccordion title="Description du produit" defaultOpen={false}>
              <p className="whitespace-pre-line">
                {product.longDescription?.trim() || product.description}
              </p>
              {product.collection?.name?.trim() ? (
                <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
                  <span className="font-semibold text-zinc-900 dark:text-white">Collection : </span>
                  {collectionSeg ? (
                    <Link
                      href={`/collection/${encodeURIComponent(collectionSeg)}`}
                      className="text-[#b45309] underline underline-offset-2 hover:text-[#d4af37] dark:text-[#d4af37]"
                    >
                      {product.collection.name.trim()}
                    </Link>
                  ) : (
                    product.collection.name.trim()
                  )}
                </p>
              ) : null}
              <p className="mt-4 font-mono text-[11px] text-zinc-500 dark:text-zinc-500">
                Réf. {product.sku}
              </p>
            </ProductDetailAccordion>
            <ProductDetailAccordion title="Composition et soin" defaultOpen={false}>
              {product.compositionCare?.length ? (
                <ul className="list-disc space-y-2 pl-5 marker:text-zinc-400">
                  {product.compositionCare.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="italic text-zinc-500">
                  Composition et conseils d&apos;entretien non communiqués pour cet article.
                </p>
              )}
            </ProductDetailAccordion>
            <ProductDetailAccordion title="Taille et ajustement" defaultOpen={false}>
              <div className="space-y-3">
                {product.sizeFitLabel?.trim() ? (
                  <p className="font-semibold text-zinc-800 dark:text-zinc-200">{product.sizeFitLabel}</p>
                ) : null}
                {product.sizeFitText?.trim() ? (
                  <p className="whitespace-pre-line">{product.sizeFitText}</p>
                ) : null}
                {product.sizes?.length ? (
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      Tailles proposées :{" "}
                    </span>
                    <span className="tabular-nums">{product.sizes.join(" · ")}</span>
                  </p>
                ) : null}
                {!product.sizeFitLabel?.trim() &&
                !product.sizeFitText?.trim() &&
                !product.sizes?.length ? (
                  <p className="italic text-zinc-500">Informations de coupe non disponibles.</p>
                ) : null}
              </div>
            </ProductDetailAccordion>
          </div>
        </section>

        {relatedProducts.length ? (
          <section className="mt-20 border-t border-zinc-200 pt-16 dark:border-zinc-800">
            <div className="mb-10 flex items-center justify-between gap-4">
              <div>
                <span className="inline-block h-1 w-10 rounded-full bg-[#d4af37]" aria-hidden />
                <h2 className="mt-3 text-xl font-bold tracking-tight text-zinc-900 dark:text-white md:text-2xl">
                  Dans le même esprit
                </h2>
                <p className="mt-1 text-sm text-zinc-500">Produits proches de votre sélection.</p>
              </div>
              <Link
                href="/#catalogue"
                className="hidden text-sm font-semibold text-[#b45309] hover:underline dark:text-[#d4af37] sm:inline"
              >
                Catalogue →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:grid-cols-3 lg:grid-cols-4">
              {relatedProducts.slice(0, 8).map((p) => (
                <ProductCard key={p.sku} product={p as ProductCardProduct} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {lightbox && activeSrc ? (
        <button
          type="button"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(false)}
          aria-label="Fermer"
        >
          <img
            src={activeSrc}
            alt=""
            className="max-h-[92vh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </button>
      ) : null}
    </div>
  );
}
