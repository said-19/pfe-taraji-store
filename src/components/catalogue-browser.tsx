"use client";

import { tarajiCtaClass } from "../lib/taraji-cta";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SitePageHero } from "./site-page-hero";
import ProductCard from "./product-card";
import type { ProductCardProduct } from "./product-card";
import {
  mainCategoryLabelFr,
  subCategoryLabelFr,
} from "../lib/catalog-labels";
import type { CatalogueAnchorRow } from "../lib/catalogue-anchors";
import { collectionPathSegmentFromName } from "../lib/collection-url";
import { isFlocageOfferedToClient } from "../lib/jersey-flocage";
import type { PublicProduct } from "../lib/products-api";

type SortMode = "recent" | "oldest" | "price_asc" | "price_desc";

const CATALOGUE_PAGE_SIZE = 24;

type CatalogueFilterPanelId =
  | "genre"
  | "type"
  | "size"
  | "color"
  | "collection"
  | "sort"
  | "price";

const SORT_LABELS: Record<SortMode, string> = {
  recent: "Plus récent",
  oldest: "Plus ancien",
  price_asc: "Prix croissant",
  price_desc: "Prix décroissant",
};

function FilterChevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`ml-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`}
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

function effectivePrice(p: PublicProduct): number {
  if (p.promoPrice != null && p.price != null && p.promoPrice < p.price) return p.promoPrice;
  return p.price;
}

function normColor(c: string): string {
  return c.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function filterByCategoryUrl(
  products: PublicProduct[],
  main?: string,
  sub?: string,
  promoOnly?: boolean,
  flocageOnly?: boolean,
): PublicProduct[] {
  let list = products;
  if (promoOnly) {
    list = list.filter((p) => p.promoPrice != null && p.price != null && p.promoPrice < p.price);
  }
  if (flocageOnly) {
    list = list.filter(isFlocageOfferedToClient);
  }
  if (main) {
    list = list.filter((p) => p.mainCategory === main && (!sub || p.subCategory === sub));
  }
  return list;
}

function hasSizeMatch(p: PublicProduct, selected: Set<string>): boolean {
  if (selected.size === 0) return true;
  const want = [...selected].map((s) => s.trim().toLowerCase());
  for (const row of p.sizeStock ?? []) {
    if (row.stock > 0 && want.includes(row.size.trim().toLowerCase())) return true;
  }
  if (!(p.sizeStock?.length ?? 0) && p.stock > 0) {
    for (const s of p.sizes ?? []) {
      if (want.includes(s.trim().toLowerCase())) return true;
    }
  }
  return false;
}

function matchesColors(p: PublicProduct, selected: Set<string>): boolean {
  if (selected.size === 0) return true;
  const set = new Set((p.colors ?? []).map(normColor));
  for (const c of selected) {
    if (set.has(normColor(c))) return true;
  }
  return false;
}

function applyAdvanced(
  list: PublicProduct[],
  sizes: Set<string>,
  colors: Set<string>,
  collectionSlug: string,
  priceMin: string,
  priceMax: string,
): PublicProduct[] {
  const minN = priceMin.trim() === "" ? null : Number(priceMin);
  const maxN = priceMax.trim() === "" ? null : Number(priceMax);
  return list.filter((p) => {
    if (!hasSizeMatch(p, sizes)) return false;
    if (!matchesColors(p, colors)) return false;
    if (collectionSlug) {
      const n = p.collection?.name;
      if (!n || collectionPathSegmentFromName(n) !== collectionSlug) return false;
    }
    const pr = effectivePrice(p);
    if (minN != null && Number.isFinite(minN) && pr < minN) return false;
    if (maxN != null && Number.isFinite(maxN) && pr > maxN) return false;
    return true;
  });
}

function sortProducts(list: PublicProduct[], mode: SortMode): PublicProduct[] {
  const out = [...list];
  const t = (p: PublicProduct) => {
    if (!p.createdAt) return null;
    const ms = new Date(p.createdAt).getTime();
    return Number.isFinite(ms) ? ms : null;
  };
  switch (mode) {
    case "recent":
      return out.sort((a, b) => {
        const ta = t(a);
        const tb = t(b);
        if (ta == null && tb == null) return 0;
        if (ta == null) return 1;
        if (tb == null) return -1;
        return tb - ta;
      });
    case "oldest":
      return out.sort((a, b) => {
        const ta = t(a);
        const tb = t(b);
        if (ta == null && tb == null) return 0;
        if (ta == null) return 1;
        if (tb == null) return -1;
        return ta - tb;
      });
    case "price_asc":
      return out.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    case "price_desc":
      return out.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    default:
      return out;
  }
}

type Props = {
  products: PublicProduct[];
  anchorRows: CatalogueAnchorRow[];
  /** Si l’URL contient `?meilleures=1`, filtre sur ces SKU (chargés côté serveur). */
  bestsellerSkus?: string[];
  /** Si l’URL contient `?featured=1`, filtre sur ces SKU (depuis Home « Sélection officielle »). */
  featuredSkus?: string[];
  /** Page collection : pas de hero ici, filtres alignés catalogue sans genre/type/collection. */
  embedInCollection?: boolean;
};

export function CatalogueBrowser({
  products,
  anchorRows,
  bestsellerSkus,
  featuredSkus,
  embedInCollection = false,
}: Props) {
  const router = useRouter();
  const sp = useSearchParams();
  const mainFilter = sp.get("main")?.trim() || undefined;
  const subFilter = sp.get("sub")?.trim() || undefined;
  const promoOnly = sp.get("promo") === "1" || sp.get("promo") === "true";
  const flocageOnly = sp.get("flocage") === "1" || sp.get("flocage") === "true";
  const nouveautesOnly = sp.get("nouveautes") === "1" || sp.get("nouveautes") === "true";
  const meilleuresOnly = sp.get("meilleures") === "1" || sp.get("meilleures") === "true";
  const featuredOnly = sp.get("featured") === "1" || sp.get("featured") === "true";

  const [sizesPick, setSizesPick] = useState<Set<string>>(() => new Set());
  const [colorsPick, setColorsPick] = useState<Set<string>>(() => new Set());
  const [collectionSlug, setCollectionSlug] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [cataloguePageByFilterKey, setCataloguePageByFilterKey] = useState<Record<string, number>>({});
  const [filterPanelOpen, setFilterPanelOpen] = useState<CatalogueFilterPanelId | null>(null);
  const [mobileFilterPanelOpen, setMobileFilterPanelOpen] = useState<CatalogueFilterPanelId | null>(null);
  const catalogueFilterStripRef = useRef<HTMLDivElement>(null);

  const sizesPickKey = useMemo(() => [...sizesPick].sort().join("\u0000"), [sizesPick]);
  const colorsPickKey = useMemo(() => [...colorsPick].sort().join("\u0000"), [colorsPick]);

  const bestsellerSkuSet = useMemo(() => {
    if (!meilleuresOnly || !bestsellerSkus?.length) return null;
    return new Set(bestsellerSkus.map((s) => s.trim().toLowerCase()).filter(Boolean));
  }, [meilleuresOnly, bestsellerSkus]);

  const featuredSkuSet = useMemo(() => {
    if (!featuredOnly || !featuredSkus?.length) return null;
    return new Set(featuredSkus.map((s) => s.trim().toLowerCase()).filter(Boolean));
  }, [featuredOnly, featuredSkus]);

  const categoryBase = useMemo(() => {
    let list = filterByCategoryUrl(products, mainFilter, subFilter, promoOnly, flocageOnly);
    if (nouveautesOnly) {
      list = list.filter((p) => p.isNew === true);
    }
    if (bestsellerSkuSet) {
      list = list.filter((p) => bestsellerSkuSet.has(p.sku.trim().toLowerCase()));
    }
    if (featuredSkuSet) {
      list = list.filter((p) => featuredSkuSet.has(p.sku.trim().toLowerCase()));
    }
    return list;
  }, [
    products,
    mainFilter,
    subFilter,
    promoOnly,
    flocageOnly,
    nouveautesOnly,
    bestsellerSkuSet,
    featuredSkuSet,
  ]);

  const facetSizes = useMemo(() => {
    const acc = new Set<string>();
    for (const p of categoryBase) {
      for (const row of p.sizeStock ?? []) {
        if (row.stock > 0 && row.size.trim()) acc.add(row.size.trim());
      }
      if (!(p.sizeStock?.length ?? 0) && p.stock > 0) {
        for (const s of p.sizes ?? []) {
          if (s.trim()) acc.add(s.trim());
        }
      }
    }
    return [...acc].sort((a, b) =>
      a.localeCompare(b, "fr", { numeric: true, sensitivity: "base" }),
    );
  }, [categoryBase]);

  const facetColors = useMemo(() => {
    const acc = new Set<string>();
    for (const p of categoryBase) {
      for (const c of p.colors ?? []) {
        if (c.trim()) acc.add(c.trim());
      }
    }
    return [...acc].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
  }, [categoryBase]);

  const facetCollections = useMemo(() => {
    const bySlug = new Map<string, string>();
    for (const p of categoryBase) {
      const n = p.collection?.name?.trim();
      if (!n) continue;
      const slug = collectionPathSegmentFromName(n);
      if (slug && !bySlug.has(slug)) bySlug.set(slug, n);
    }
    return [...bySlug.entries()]
      .sort((a, b) => a[1].localeCompare(b[1], "fr"))
      .map(([slug, name]) => ({ slug, name }));
  }, [categoryBase]);

  const hasActiveAdvanced = useMemo(() => {
    return (
      sizesPick.size > 0 ||
      colorsPick.size > 0 ||
      Boolean(collectionSlug) ||
      searchQuery.trim() !== "" ||
      sortMode !== "recent" ||
      priceMin.trim() !== "" ||
      priceMax.trim() !== ""
    );
  }, [sizesPick, colorsPick, collectionSlug, searchQuery, sortMode, priceMin, priceMax]);

  const activeAdvancedCount = useMemo(() => {
    let n = 0;
    if (sizesPick.size > 0) n += 1;
    if (colorsPick.size > 0) n += 1;
    if (collectionSlug) n += 1;
    if (searchQuery.trim() !== "") n += 1;
    if (sortMode !== "recent") n += 1;
    if (priceMin.trim() !== "") n += 1;
    if (priceMax.trim() !== "") n += 1;
    return n;
  }, [sizesPick, colorsPick, collectionSlug, searchQuery, sortMode, priceMin, priceMax]);

  const processList = useCallback(
    (list: PublicProduct[]) => {
      const q = searchQuery.trim().toLowerCase();
      const withSearch = q
        ? list.filter((p) => `${p.title} ${p.sku} ${p.mainCategory} ${p.subCategory}`.toLowerCase().includes(q))
        : list;
      const f = applyAdvanced(withSearch, sizesPick, colorsPick, collectionSlug, priceMin, priceMax);
      return sortProducts(f, sortMode);
    },
    [sizesPick, colorsPick, collectionSlug, searchQuery, priceMin, priceMax, sortMode],
  );

  const showGrouped = false;

  /** Filtres visibles sur toutes les vues catalogue (y compris accueil catalogue). */
  const showCategoryTagAndFilters = true;

  const title = promoOnly
    ? "Promotions"
    : flocageOnly
      ? "Maillots personnalisables"
      : nouveautesOnly
        ? "Nouveautés"
        : meilleuresOnly
          ? "Meilleures ventes"
          : featuredOnly
            ? "Sélection officielle"
          : mainFilter && subFilter
            ? `${mainCategoryLabelFr(mainFilter)} · ${subCategoryLabelFr(subFilter)}`
            : mainFilter
              ? mainCategoryLabelFr(mainFilter)
              : "Catalogue";

  const heroBreadcrumbs = useMemo(() => {
    const home = { label: "Accueil", href: "/" };
    if (promoOnly) {
      return [home, { label: "Promotions" }];
    }
    if (nouveautesOnly) {
      return [home, { label: "Catalogue", href: "/catalogue" }, { label: "Nouveautés" }];
    }
    if (meilleuresOnly) {
      return [home, { label: "Catalogue", href: "/catalogue" }, { label: "Meilleures ventes" }];
    }
    if (featuredOnly) {
      return [home, { label: "Catalogue", href: "/catalogue" }, { label: "Sélection officielle" }];
    }
    if (flocageOnly) {
      return [home, { label: "Catalogue", href: "/catalogue" }, { label: "Maillots personnalisables" }];
    }
    if (mainFilter && subFilter) {
      return [
        home,
        { label: "Catalogue", href: "/catalogue" },
        {
          label: mainCategoryLabelFr(mainFilter),
          href: `/catalogue?main=${encodeURIComponent(mainFilter)}`,
        },
        { label: subCategoryLabelFr(subFilter) },
      ];
    }
    if (mainFilter) {
      return [home, { label: "Catalogue", href: "/catalogue" }, { label: mainCategoryLabelFr(mainFilter) }];
    }
    return [home, { label: "Catalogue" }];
  }, [promoOnly, flocageOnly, nouveautesOnly, meilleuresOnly, featuredOnly, mainFilter, subFilter]);

  const finalForFlatGrid = useMemo(() => processList(categoryBase), [categoryBase, processList]);

  const catalogueFilterKey = useMemo(
    () =>
      [
        mainFilter ?? "",
        subFilter ?? "",
        promoOnly ? "1" : "0",
        flocageOnly ? "1" : "0",
        nouveautesOnly ? "1" : "0",
        meilleuresOnly ? "1" : "0",
        featuredOnly ? "1" : "0",
        sizesPickKey,
        colorsPickKey,
        collectionSlug,
        sortMode,
        priceMin,
        priceMax,
      ].join("|"),
    [
      mainFilter,
      subFilter,
      promoOnly,
      flocageOnly,
      nouveautesOnly,
      meilleuresOnly,
      featuredOnly,
      sizesPickKey,
      colorsPickKey,
      collectionSlug,
      sortMode,
      priceMin,
      priceMax,
    ],
  );

  const catalogueTotalPages = Math.max(1, Math.ceil(finalForFlatGrid.length / CATALOGUE_PAGE_SIZE));

  const cataloguePageRaw = cataloguePageByFilterKey[catalogueFilterKey] ?? 1;
  const cataloguePage = Math.min(cataloguePageRaw, catalogueTotalPages);

  const setCataloguePage = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setCataloguePageByFilterKey((m) => {
        const prev = Math.min(m[catalogueFilterKey] ?? 1, catalogueTotalPages);
        const next = typeof updater === "function" ? (updater as (p: number) => number)(prev) : updater;
        const clamped = Math.min(Math.max(1, next), catalogueTotalPages);
        if (clamped === (m[catalogueFilterKey] ?? 1)) return m;
        return { ...m, [catalogueFilterKey]: clamped };
      });
    },
    [catalogueFilterKey, catalogueTotalPages],
  );

  const pagedFlatGrid = useMemo(() => {
    const start = (cataloguePage - 1) * CATALOGUE_PAGE_SIZE;
    return finalForFlatGrid.slice(start, start + CATALOGUE_PAGE_SIZE);
  }, [finalForFlatGrid, cataloguePage]);

  const cataloguePageWindow = useMemo(() => {
    const total = catalogueTotalPages;
    const span = 4;
    if (total <= span) return Array.from({ length: total }, (_, i) => i + 1);
    const start = Math.min(Math.max(1, cataloguePage - 1), Math.max(1, total - span + 1));
    return Array.from({ length: span }, (_, i) => start + i);
  }, [cataloguePage, catalogueTotalPages]);

  const pushCatalogueQuery = useCallback(
    (mutate: (p: URLSearchParams) => void) => {
      const params = new URLSearchParams(sp.toString());
      mutate(params);
      const q = params.toString();
      router.push(q ? `/catalogue?${q}` : "/catalogue");
    },
    [router, sp],
  );
  const countLabel = useMemo(() => {
    const n = finalForFlatGrid.length;
    return `${n} article${n !== 1 ? "s" : ""}`;
  }, [finalForFlatGrid.length]);

  const clearAdvanced = useCallback(() => {
    setSizesPick(new Set());
    setColorsPick(new Set());
    setCollectionSlug("");
    setSearchQuery("");
    setSortMode("recent");
    setPriceMin("");
    setPriceMax("");
  }, []);

  useEffect(() => {
    if (showCategoryTagAndFilters) return;
    clearAdvanced();
    setFilterPanelOpen(null);
    setMobileFiltersOpen(false);
  }, [showCategoryTagAndFilters, clearAdvanced]);

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileFiltersOpen]);

  useEffect(() => {
    if (!filterPanelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterPanelOpen(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      const el = catalogueFilterStripRef.current;
      if (el && !el.contains(e.target as Node)) setFilterPanelOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [filterPanelOpen]);

  const toggleFilterPanel = useCallback((id: CatalogueFilterPanelId) => {
    setFilterPanelOpen((cur) => (cur === id ? null : id));
  }, []);

  const heroTone: "light" | "dark" = "dark";
  const embed = embedInCollection === true;

  return (
    <div className={embed ? "w-full text-zinc-900" : "min-h-screen bg-[#f6f6f8] pb-24 text-zinc-900"}>
      {!embed ? (
        <SitePageHero tone={heroTone} title={title} breadcrumbs={heroBreadcrumbs} subtitle={countLabel} />
      ) : null}

      <div className={embed ? "w-full" : "mx-auto mt-6 max-w-7xl px-4 md:mt-8"}>
        {showCategoryTagAndFilters ? (
        <section className="rounded-2xl border border-zinc-200 bg-white/95 p-4 shadow-[0_20px_50px_-32px_rgba(0,0,0,0.45)]">
          <div
            ref={catalogueFilterStripRef}
            className="hidden md:block"
            aria-label="Affiner la sélection"
          >
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-start gap-2 lg:gap-2.5">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Recherche"
                  className="h-[44px] w-[min(100%,10rem)] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-semibold text-zinc-900"
                />
                {/* Genre */}
                <div className={embed ? "hidden" : "relative"}>
                  <button
                    type="button"
                    aria-expanded={filterPanelOpen === "genre"}
                    aria-haspopup="listbox"
                    onClick={() => toggleFilterPanel("genre")}
                    className={`flex w-[min(100%,10.5rem)] flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition sm:w-auto ${
                      filterPanelOpen === "genre"
                        ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Catégorie</span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[13px] font-bold text-zinc-900">
                        {mainFilter ? mainCategoryLabelFr(mainFilter) : "Tous"}
                      </span>
                      <FilterChevron open={filterPanelOpen === "genre"} />
                    </span>
                  </button>
                  {filterPanelOpen === "genre" ? (
                    <ul
                      role="listbox"
                      className="absolute left-0 top-full z-50 mt-1 max-h-64 min-w-[12rem] overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl ring-1 ring-black/[0.04]"
                    >
                      <li>
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm text-zinc-800 hover:bg-zinc-50"
                          onClick={() => {
                            pushCatalogueQuery((p) => {
                              p.delete("main");
                              p.delete("sub");
                            });
                            setFilterPanelOpen(null);
                          }}
                        >
                          Tous
                        </button>
                      </li>
                      {anchorRows.map(({ main }) => (
                        <li key={main}>
                          <button
                            type="button"
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                              mainFilter === main ? "bg-zinc-100 font-semibold text-zinc-900" : "text-zinc-800"
                            }`}
                            onClick={() => {
                              pushCatalogueQuery((p) => {
                                p.set("main", main);
                                p.delete("sub");
                              });
                              setFilterPanelOpen(null);
                            }}
                          >
                            {mainCategoryLabelFr(main)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                {/* Type */}
                <div className={embed ? "hidden" : "relative"}>
                  <button
                    type="button"
                    aria-expanded={filterPanelOpen === "type"}
                    disabled={!mainFilter}
                    onClick={() => mainFilter && toggleFilterPanel("type")}
                    className={`flex w-[min(100%,11rem)] flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition sm:w-auto ${
                      !mainFilter ? "cursor-not-allowed opacity-40" : ""
                    } ${
                      filterPanelOpen === "type"
                        ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Sous-catégorie</span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[13px] font-bold text-zinc-900">
                        {subFilter ? subCategoryLabelFr(subFilter) : "Tous"}
                      </span>
                      <FilterChevron open={filterPanelOpen === "type"} />
                    </span>
                  </button>
                  {filterPanelOpen === "type" && mainFilter ? (
                    <ul
                      role="listbox"
                      className="absolute left-0 top-full z-50 mt-1 max-h-64 min-w-[12rem] overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl ring-1 ring-black/[0.04]"
                    >
                      <li>
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm text-zinc-800 hover:bg-zinc-50"
                          onClick={() => {
                            pushCatalogueQuery((p) => p.delete("sub"));
                            setFilterPanelOpen(null);
                          }}
                        >
                          Tous les types
                        </button>
                      </li>
                      {(anchorRows.find((r) => r.main === mainFilter)?.subs ?? []).map((sub) => (
                        <li key={sub}>
                          <button
                            type="button"
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                              subFilter === sub ? "bg-zinc-100 font-semibold text-zinc-900" : "text-zinc-800"
                            }`}
                            onClick={() => {
                              pushCatalogueQuery((p) => p.set("sub", sub));
                              setFilterPanelOpen(null);
                            }}
                          >
                            {subCategoryLabelFr(sub)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                {/* Taille */}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={filterPanelOpen === "size"}
                    onClick={() => toggleFilterPanel("size")}
                    className={`flex w-[min(100%,9rem)] flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition sm:w-auto ${
                      filterPanelOpen === "size"
                        ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Taille</span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[13px] font-bold text-zinc-900">
                        {[...sizesPick][0] ?? "Toutes"}
                      </span>
                      <FilterChevron open={filterPanelOpen === "size"} />
                    </span>
                  </button>
                  {filterPanelOpen === "size" ? (
                    <ul
                      role="listbox"
                      className="absolute left-0 top-full z-50 mt-1 max-h-64 min-w-[9rem] overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl ring-1 ring-black/[0.04]"
                    >
                      <li>
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50"
                          onClick={() => {
                            setSizesPick(new Set());
                            setFilterPanelOpen(null);
                          }}
                        >
                          Toutes
                        </button>
                      </li>
                      {facetSizes.map((s) => (
                        <li key={s}>
                          <button
                            type="button"
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                              sizesPick.has(s) ? "bg-zinc-100 font-semibold" : ""
                            }`}
                            onClick={() => {
                              setSizesPick(new Set([s]));
                              setFilterPanelOpen(null);
                            }}
                          >
                            {s}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                {/* Couleur */}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={filterPanelOpen === "color"}
                    onClick={() => toggleFilterPanel("color")}
                    className={`flex w-[min(100%,9rem)] flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition sm:w-auto ${
                      filterPanelOpen === "color"
                        ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Couleur</span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[13px] font-bold text-zinc-900">
                        {[...colorsPick][0] ?? "Toutes"}
                      </span>
                      <FilterChevron open={filterPanelOpen === "color"} />
                    </span>
                  </button>
                  {filterPanelOpen === "color" ? (
                    <ul
                      role="listbox"
                      className="absolute left-0 top-full z-50 mt-1 max-h-64 min-w-[10rem] overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl ring-1 ring-black/[0.04]"
                    >
                      <li>
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50"
                          onClick={() => {
                            setColorsPick(new Set());
                            setFilterPanelOpen(null);
                          }}
                        >
                          Toutes
                        </button>
                      </li>
                      {facetColors.map((c) => (
                        <li key={c}>
                          <button
                            type="button"
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                              colorsPick.has(c) ? "bg-zinc-100 font-semibold" : ""
                            }`}
                            onClick={() => {
                              setColorsPick(new Set([c]));
                              setFilterPanelOpen(null);
                            }}
                          >
                            {c}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                {/* Collection */}
                <div className={embed ? "hidden" : "relative"}>
                  <button
                    type="button"
                    aria-expanded={filterPanelOpen === "collection"}
                    onClick={() => toggleFilterPanel("collection")}
                    className={`flex w-[min(100%,11rem)] flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition sm:w-auto ${
                      filterPanelOpen === "collection"
                        ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Collection</span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[13px] font-bold text-zinc-900">
                        {facetCollections.find((c) => c.slug === collectionSlug)?.name ?? "Toutes"}
                      </span>
                      <FilterChevron open={filterPanelOpen === "collection"} />
                    </span>
                  </button>
                  {filterPanelOpen === "collection" ? (
                    <ul
                      role="listbox"
                      className="absolute left-0 top-full z-50 mt-1 max-h-64 min-w-[12rem] overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl ring-1 ring-black/[0.04]"
                    >
                      <li>
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50"
                          onClick={() => {
                            setCollectionSlug("");
                            setFilterPanelOpen(null);
                          }}
                        >
                          Toutes
                        </button>
                      </li>
                      {facetCollections.map(({ slug, name }) => (
                        <li key={slug}>
                          <button
                            type="button"
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                              collectionSlug === slug ? "bg-zinc-100 font-semibold" : ""
                            }`}
                            onClick={() => {
                              setCollectionSlug(slug);
                              setFilterPanelOpen(null);
                            }}
                          >
                            {name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                {/* Prix */}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={filterPanelOpen === "price"}
                    onClick={() => toggleFilterPanel("price")}
                    className={`flex flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition ${
                      filterPanelOpen === "price"
                        ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Prix (TND)</span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[12px] font-bold text-zinc-900">
                        {priceMin.trim() || priceMax.trim()
                          ? `${priceMin.trim() || "—"} → ${priceMax.trim() || "—"}`
                          : "Libre"}
                      </span>
                      <FilterChevron open={filterPanelOpen === "price"} />
                    </span>
                  </button>
                  {filterPanelOpen === "price" ? (
                    <div className="absolute left-0 top-full z-50 mt-1 w-[min(calc(100vw-2rem),16rem)] rounded-lg border border-zinc-200 bg-white p-3 shadow-xl ring-1 ring-black/[0.04]">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[10px] font-semibold uppercase text-zinc-500">
                          Min
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="1"
                            value={priceMin}
                            onChange={(e) => setPriceMin(e.target.value)}
                            className="font-catalog-filters mt-1 w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
                          />
                        </label>
                        <label className="text-[10px] font-semibold uppercase text-zinc-500">
                          Max
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="1"
                            value={priceMax}
                            onChange={(e) => setPriceMax(e.target.value)}
                            className="font-catalog-filters mt-1 w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        className="mt-3 w-full rounded-md bg-gradient-to-r from-[#d4af37] to-[#b8943f] py-2 text-xs font-bold uppercase tracking-wide text-black shadow-sm transition hover:brightness-110"
                        onClick={() => setFilterPanelOpen(null)}
                      >
                        Appliquer
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-expanded={filterPanelOpen === "sort"}
                  onClick={() => toggleFilterPanel("sort")}
                  className={`flex min-w-[10.5rem] flex-col items-stretch gap-0.5 rounded-lg border px-2.5 py-2 text-left transition ${
                    filterPanelOpen === "sort"
                      ? "border-[#1e3a5f] bg-zinc-50 ring-2 ring-[#1e3a5f]/15"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Classer par</span>
                  <span className="flex items-center justify-between gap-1">
                    <span className="truncate text-[13px] font-bold text-zinc-900">{SORT_LABELS[sortMode]}</span>
                    <FilterChevron open={filterPanelOpen === "sort"} />
                  </span>
                </button>
                {filterPanelOpen === "sort" ? (
                  <ul
                    role="listbox"
                    className="absolute right-0 top-full z-50 mt-1 min-w-[11rem] overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl ring-1 ring-black/[0.04]"
                  >
                    {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
                      <li key={mode}>
                        <button
                          type="button"
                          className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${
                            sortMode === mode ? "bg-zinc-100 font-semibold" : ""
                          }`}
                          onClick={() => {
                            setSortMode(mode);
                            setFilterPanelOpen(null);
                          }}
                        >
                          {SORT_LABELS[mode]}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>

            {hasActiveAdvanced ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Filtres actifs</span>
                {sizesPick.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSizesPick(new Set())}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:border-[#d4af37]/50"
                  >
                    Taille : {[...sizesPick][0]}
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                {colorsPick.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setColorsPick(new Set())}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:border-[#d4af37]/50"
                  >
                    Couleur : {[...colorsPick][0]}
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                {collectionSlug ? (
                  <button
                    type="button"
                    onClick={() => setCollectionSlug("")}
                    className="inline-flex max-w-[14rem] items-center gap-1 truncate rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:border-[#d4af37]/50"
                  >
                    {facetCollections.find((c) => c.slug === collectionSlug)?.name ?? collectionSlug}
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                {searchQuery.trim() !== "" ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:border-[#d4af37]/50"
                  >
                    Recherche : {searchQuery.trim()}
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                {sortMode !== "recent" ? (
                  <button
                    type="button"
                    onClick={() => setSortMode("recent")}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:border-[#d4af37]/50"
                  >
                    Tri : {SORT_LABELS[sortMode]}
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                {(priceMin.trim() || priceMax.trim()) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPriceMin("");
                      setPriceMax("");
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:border-[#d4af37]/50"
                  >
                    Prix {priceMin.trim() || "…"}–{priceMax.trim() || "…"} TND
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={clearAdvanced}
                  className="ml-auto text-[11px] font-bold uppercase tracking-wide text-[#1e3a5f] underline-offset-2 hover:underline"
                >
                  Tout effacer
                </button>
              </div>
            ) : null}
          </div>

          <div className="mt-3 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileFilterPanelOpen(null);
                setMobileFiltersOpen(true);
              }}
              className="font-catalog-filters relative w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-left text-sm font-semibold text-zinc-700"
            >
              Filtres avancés
              {activeAdvancedCount > 0 ? (
                <span className="absolute right-3 top-1/2 flex h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#1e3a5f] px-1.5 text-[10px] font-bold text-white tabular-nums">
                  {activeAdvancedCount}
                </span>
              ) : null}
            </button>
          </div>
        </section>
        ) : null}
      <section className="mt-8">
        {!showGrouped ? (
          <>
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-4">
              {pagedFlatGrid.map((p) => (
                <ProductCard key={p.sku} product={p as ProductCardProduct} />
              ))}
            </div>
            {catalogueTotalPages > 1 ? (
              <nav
                className="mt-12 flex flex-wrap items-center justify-center gap-2"
                aria-label="Pagination du catalogue"
              >
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-[#1e3a5f] transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Page précédente"
                  disabled={cataloguePage <= 1}
                  onClick={() => setCataloguePage((p) => Math.max(1, p - 1))}
                >
                  ‹
                </button>
                {cataloguePageWindow.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Page ${n}`}
                    aria-current={n === cataloguePage ? "page" : undefined}
                    onClick={() => setCataloguePage(n)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border text-sm font-semibold tabular-nums transition ${
                      n === cataloguePage
                        ? "border-[#1e3a5f] bg-[#1e3a5f] text-white ring-2 ring-[#1e3a5f] ring-offset-2 ring-offset-[#f6f6f8]"
                        : "border-zinc-300 bg-white text-[#1e3a5f] hover:border-zinc-400"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-[#1e3a5f] transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Page suivante"
                  disabled={cataloguePage >= catalogueTotalPages}
                  onClick={() => setCataloguePage((p) => Math.min(catalogueTotalPages, p + 1))}
                >
                  ›
                </button>
              </nav>
            ) : null}
          </>
        ) : (
          anchorRows.map(({ main, subs }) => {
            const subBlocks = subs
              .map((sub) => {
                const slice = products.filter((p) => p.mainCategory === main && p.subCategory === sub);
                const processed = processList(slice);
                if (!processed.length) return null;
                return (
                  <div key={sub} className="mb-14 last:mb-0">
                    <h3 className="font-taraji-display mb-6 flex flex-wrap items-center gap-3 text-[clamp(1.15rem,4.6vw,1.5rem)] uppercase tracking-wide text-zinc-900 md:text-2xl">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#d4af37]" aria-hidden />
                      {subCategoryLabelFr(sub)}
                      <span className="text-sm font-normal normal-case tracking-normal text-zinc-400">
                        {processed.length} article{processed.length > 1 ? "s" : ""}
                      </span>
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:grid-cols-3 lg:grid-cols-4">
                      {processed.map((p) => (
                        <ProductCard key={p.sku} product={p as ProductCardProduct} />
                      ))}
                    </div>
                  </div>
                );
              })
              .filter(Boolean);
            if (!subBlocks.length) return null;
            return (
              <section key={main} className="mb-16 border-t border-zinc-200 pt-14 first:mt-2 first:border-t-0 first:pt-0">
                <div className="mb-10">
                  <span
                    className="inline-block h-1 w-14 rounded-full bg-gradient-to-r from-[#b91c1c] to-[#d4af37]"
                    aria-hidden
                  />
                  <h2 className="font-taraji-display mt-4 text-[clamp(1.55rem,7vw,2.2rem)] uppercase tracking-wide text-zinc-900 md:text-4xl">
                    {mainCategoryLabelFr(main)}
                  </h2>
                </div>
                {subBlocks}
              </section>
            );
          })
        )}

        {!showGrouped && mainFilter && !finalForFlatGrid.length ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-16 text-center">
            <p className="text-sm font-medium text-zinc-700">
              Aucun article ne correspond à ces critères.
            </p>
            <button
              type="button"
              onClick={clearAdvanced}
              className="mt-4 text-sm font-semibold text-[#d4af37] underline"
            >
              Réinitialiser les filtres
            </button>
            <Link
              href="/catalogue"
              className="mt-2 block text-sm font-semibold text-zinc-500 hover:text-zinc-900"
            >
              Afficher tout le catalogue
            </Link>
          </div>
        ) : null}

        {!products.length ? (
          <div className="mx-auto mt-8 max-w-md rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-zinc-700">Catalogue indisponible</p>
            <p className="mt-2 text-xs text-zinc-500">Vérifiez MongoDB et le backend (port 3001).</p>
          </div>
        ) : null}
      </section>
      </div>

      {mobileFiltersOpen ? (
        <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true" aria-label="Filtres catalogue">
          <button
            type="button"
            className="absolute inset-0 bg-black/70"
            aria-label="Fermer les filtres"
            onClick={() => {
              setMobileFilterPanelOpen(null);
              setMobileFiltersOpen(false);
            }}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl border-t border-zinc-300 bg-zinc-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-catalog-filters text-base font-bold text-zinc-900">Filtres</p>
              <button
                type="button"
                onClick={() => {
                  setMobileFilterPanelOpen(null);
                  setMobileFiltersOpen(false);
                }}
                className="rounded-md px-2 py-1 text-zinc-600"
              >
                ✕
              </button>
            </div>

            {hasActiveAdvanced ? (
              <div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-zinc-200 bg-white p-3">
                <span className="w-full text-[10px] font-bold uppercase tracking-wide text-zinc-400">Actifs</span>
                {sizesPick.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSizesPick(new Set())}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800"
                  >
                    Taille : {[...sizesPick][0]} <span aria-hidden>×</span>
                  </button>
                ) : null}
                {colorsPick.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setColorsPick(new Set())}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800"
                  >
                    Couleur : {[...colorsPick][0]} <span aria-hidden>×</span>
                  </button>
                ) : null}
                {collectionSlug ? (
                  <button
                    type="button"
                    onClick={() => setCollectionSlug("")}
                    className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800"
                  >
                    {facetCollections.find((c) => c.slug === collectionSlug)?.name ?? collectionSlug}{" "}
                    <span aria-hidden>×</span>
                  </button>
                ) : null}
                {sortMode !== "recent" ? (
                  <button
                    type="button"
                    onClick={() => setSortMode("recent")}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800"
                  >
                    Tri : {SORT_LABELS[sortMode]} <span aria-hidden>×</span>
                  </button>
                ) : null}
                {(priceMin.trim() || priceMax.trim()) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPriceMin("");
                      setPriceMax("");
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800"
                  >
                    Prix {priceMin.trim() || "…"}–{priceMax.trim() || "…"} <span aria-hidden>×</span>
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white p-3">
                <label className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Recherche</label>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Titre, SKU..."
                  className="font-catalog-filters mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              {/* Genre mobile */}
              <div className={embed ? "hidden" : "overflow-hidden rounded-xl border border-zinc-200 bg-white"}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={mobileFilterPanelOpen === "genre"}
                  onClick={() => setMobileFilterPanelOpen((p) => (p === "genre" ? null : "genre"))}
                >
                  <span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Genre</span>
                    <span className="block text-sm font-bold text-zinc-900">
                      {mainFilter ? mainCategoryLabelFr(mainFilter) : "Tous"}
                    </span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "genre"} />
                </button>
                {mobileFilterPanelOpen === "genre" ? (
                  <div className="max-h-52 space-y-0.5 overflow-y-auto border-t border-zinc-100 bg-zinc-50/90 px-2 py-2">
                    <button
                      type="button"
                      className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-zinc-800 hover:bg-white"
                      onClick={() => {
                        pushCatalogueQuery((p) => {
                          p.delete("main");
                          p.delete("sub");
                        });
                        setMobileFilterPanelOpen(null);
                      }}
                    >
                      Tous
                    </button>
                    {anchorRows.map(({ main }) => (
                      <button
                        key={main}
                        type="button"
                        className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white ${
                          mainFilter === main ? "bg-white font-semibold text-zinc-900" : "text-zinc-800"
                        }`}
                        onClick={() => {
                          pushCatalogueQuery((p) => {
                            p.set("main", main);
                            p.delete("sub");
                          });
                          setMobileFilterPanelOpen(null);
                        }}
                      >
                        {mainCategoryLabelFr(main)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Type mobile */}
              <div
                className={
                  embed
                    ? "hidden"
                    : `overflow-hidden rounded-xl border border-zinc-200 bg-white ${!mainFilter ? "opacity-50" : ""}`
                }
              >
                <button
                  type="button"
                  disabled={!mainFilter}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left disabled:cursor-not-allowed"
                  aria-expanded={mobileFilterPanelOpen === "type"}
                  onClick={() => mainFilter && setMobileFilterPanelOpen((p) => (p === "type" ? null : "type"))}
                >
                  <span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Type de produit</span>
                    <span className="block text-sm font-bold text-zinc-900">
                      {subFilter ? subCategoryLabelFr(subFilter) : "Tous"}
                    </span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "type"} />
                </button>
                {mobileFilterPanelOpen === "type" && mainFilter ? (
                  <div className="max-h-52 space-y-0.5 overflow-y-auto border-t border-zinc-100 bg-zinc-50/90 px-2 py-2">
                    <button
                      type="button"
                      className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-zinc-800 hover:bg-white"
                      onClick={() => {
                        pushCatalogueQuery((p) => p.delete("sub"));
                        setMobileFilterPanelOpen(null);
                      }}
                    >
                      Tous les types
                    </button>
                    {(anchorRows.find((r) => r.main === mainFilter)?.subs ?? []).map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white ${
                          subFilter === sub ? "bg-white font-semibold text-zinc-900" : "text-zinc-800"
                        }`}
                        onClick={() => {
                          pushCatalogueQuery((p) => p.set("sub", sub));
                          setMobileFilterPanelOpen(null);
                        }}
                      >
                        {subCategoryLabelFr(sub)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Taille mobile */}
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={mobileFilterPanelOpen === "size"}
                  onClick={() => setMobileFilterPanelOpen((p) => (p === "size" ? null : "size"))}
                >
                  <span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Taille</span>
                    <span className="block text-sm font-bold text-zinc-900">{[...sizesPick][0] ?? "Toutes"}</span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "size"} />
                </button>
                {mobileFilterPanelOpen === "size" ? (
                  <div className="max-h-52 space-y-0.5 overflow-y-auto border-t border-zinc-100 bg-zinc-50/90 px-2 py-2">
                    <button
                      type="button"
                      className="block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white"
                      onClick={() => {
                        setSizesPick(new Set());
                        setMobileFilterPanelOpen(null);
                      }}
                    >
                      Toutes
                    </button>
                    {facetSizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white ${
                          sizesPick.has(s) ? "bg-white font-semibold" : "text-zinc-800"
                        }`}
                        onClick={() => {
                          setSizesPick(new Set([s]));
                          setMobileFilterPanelOpen(null);
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Couleur mobile */}
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={mobileFilterPanelOpen === "color"}
                  onClick={() => setMobileFilterPanelOpen((p) => (p === "color" ? null : "color"))}
                >
                  <span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Couleur</span>
                    <span className="block text-sm font-bold text-zinc-900">{[...colorsPick][0] ?? "Toutes"}</span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "color"} />
                </button>
                {mobileFilterPanelOpen === "color" ? (
                  <div className="max-h-52 space-y-0.5 overflow-y-auto border-t border-zinc-100 bg-zinc-50/90 px-2 py-2">
                    <button
                      type="button"
                      className="block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white"
                      onClick={() => {
                        setColorsPick(new Set());
                        setMobileFilterPanelOpen(null);
                      }}
                    >
                      Toutes
                    </button>
                    {facetColors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white ${
                          colorsPick.has(c) ? "bg-white font-semibold" : "text-zinc-800"
                        }`}
                        onClick={() => {
                          setColorsPick(new Set([c]));
                          setMobileFilterPanelOpen(null);
                        }}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Collection mobile */}
              <div className={embed ? "hidden" : "overflow-hidden rounded-xl border border-zinc-200 bg-white"}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={mobileFilterPanelOpen === "collection"}
                  onClick={() => setMobileFilterPanelOpen((p) => (p === "collection" ? null : "collection"))}
                >
                  <span className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Collection</span>
                    <span className="block truncate text-sm font-bold text-zinc-900">
                      {facetCollections.find((c) => c.slug === collectionSlug)?.name ?? "Toutes"}
                    </span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "collection"} />
                </button>
                {mobileFilterPanelOpen === "collection" ? (
                  <div className="max-h-52 space-y-0.5 overflow-y-auto border-t border-zinc-100 bg-zinc-50/90 px-2 py-2">
                    <button
                      type="button"
                      className="block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white"
                      onClick={() => {
                        setCollectionSlug("");
                        setMobileFilterPanelOpen(null);
                      }}
                    >
                      Toutes
                    </button>
                    {facetCollections.map(({ slug, name }) => (
                      <button
                        key={slug}
                        type="button"
                        className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white ${
                          collectionSlug === slug ? "bg-white font-semibold" : "text-zinc-800"
                        }`}
                        onClick={() => {
                          setCollectionSlug(slug);
                          setMobileFilterPanelOpen(null);
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Prix mobile */}
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={mobileFilterPanelOpen === "price"}
                  onClick={() => setMobileFilterPanelOpen((p) => (p === "price" ? null : "price"))}
                >
                  <span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Prix (TND)</span>
                    <span className="block text-sm font-bold text-zinc-900">
                      {priceMin.trim() || priceMax.trim()
                        ? `${priceMin.trim() || "—"} → ${priceMax.trim() || "—"}`
                        : "Libre"}
                    </span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "price"} />
                </button>
                {mobileFilterPanelOpen === "price" ? (
                  <div className="border-t border-zinc-100 bg-zinc-50/90 px-3 py-3">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] font-semibold uppercase text-zinc-500">
                        Min
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="1"
                          value={priceMin}
                          onChange={(e) => setPriceMin(e.target.value)}
                          className="font-catalog-filters mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm"
                        />
                      </label>
                      <label className="text-[10px] font-semibold uppercase text-zinc-500">
                        Max
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="1"
                          value={priceMax}
                          onChange={(e) => setPriceMax(e.target.value)}
                          className="font-catalog-filters mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      className={`mt-3 ${tarajiCtaClass("sm", { fullWidth: true })}`}
                      onClick={() => setMobileFilterPanelOpen(null)}
                    >
                      Appliquer
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Tri mobile */}
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={mobileFilterPanelOpen === "sort"}
                  onClick={() => setMobileFilterPanelOpen((p) => (p === "sort" ? null : "sort"))}
                >
                  <span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Classer par</span>
                    <span className="block text-sm font-bold text-zinc-900">{SORT_LABELS[sortMode]}</span>
                  </span>
                  <FilterChevron open={mobileFilterPanelOpen === "sort"} />
                </button>
                {mobileFilterPanelOpen === "sort" ? (
                  <div className="max-h-52 space-y-0.5 overflow-y-auto border-t border-zinc-100 bg-zinc-50/90 px-2 py-2">
                    {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white ${
                          sortMode === mode ? "bg-white font-semibold" : "text-zinc-800"
                        }`}
                        onClick={() => {
                          setSortMode(mode);
                          setMobileFilterPanelOpen(null);
                        }}
                      >
                        {SORT_LABELS[mode]}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={clearAdvanced}
                className="rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-700"
              >
                Tout effacer
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileFilterPanelOpen(null);
                  setMobileFiltersOpen(false);
                }}
                className={tarajiCtaClass("md")}
              >
                Terminer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
