"use client";

import { useEffect, useMemo, useState } from "react";
import ProductCard, { type ProductCardProduct } from "./product-card";
import type { MenuCategory, PublicProduct } from "../lib/products-api";
import { fetchProductsMenu } from "../lib/products-api";
import { collectionPathSegmentFromName } from "../lib/collection-url";
import { mainCategoryLabelFr, subCategoryLabelFr } from "../lib/catalog-labels";

type SortMode = "recent" | "oldest" | "price_asc" | "price_desc";

const SORT_LABELS: Record<SortMode, string> = {
  recent: "Plus récent",
  oldest: "Plus ancien",
  price_asc: "Prix croissant",
  price_desc: "Prix décroissant",
};

function effectivePrice(p: PublicProduct): number {
  if (p.promoPrice != null && p.price != null && p.promoPrice < p.price) return p.promoPrice;
  return p.price;
}

function hasSizeMatch(p: PublicProduct, size: string): boolean {
  if (!size) return true;
  const want = size.trim().toLowerCase();
  for (const row of p.sizeStock ?? []) {
    if (row.stock > 0 && row.size.trim().toLowerCase() === want) return true;
  }
  if (!(p.sizeStock?.length ?? 0) && p.stock > 0) {
    return (p.sizes ?? []).some((s) => s.trim().toLowerCase() === want);
  }
  return false;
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
      return out.sort((a, b) => (t(b) ?? 0) - (t(a) ?? 0));
    case "oldest":
      return out.sort((a, b) => (t(a) ?? 0) - (t(b) ?? 0));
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
};

export function FilterableProductGrid({ products }: Props) {
  const [query, setQuery] = useState("");
  const [mainCategory, setMainCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [collectionSlug, setCollectionSlug] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);

  useEffect(() => {
    void fetchProductsMenu()
      .then((data) => setMenuCategories(data.categories ?? []))
      .catch(() => setMenuCategories([]));
  }, []);

  const facetSizes = useMemo(() => {
    const acc = new Set<string>();
    for (const p of products) {
      for (const row of p.sizeStock ?? []) {
        if (row.stock > 0 && row.size.trim()) acc.add(row.size.trim());
      }
      if (!(p.sizeStock?.length ?? 0) && p.stock > 0) {
        for (const s of p.sizes ?? []) {
          if (s.trim()) acc.add(s.trim());
        }
      }
    }
    return [...acc].sort((a, b) => a.localeCompare(b, "fr", { numeric: true, sensitivity: "base" }));
  }, [products]);

  const facetColors = useMemo(() => {
    const acc = new Set<string>();
    for (const p of products) for (const c of p.colors ?? []) if (c.trim()) acc.add(c.trim());
    return [...acc].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
  }, [products]);

  const facetCollections = useMemo(() => {
    const bySlug = new Map<string, string>();
    for (const p of products) {
      const n = p.collection?.name?.trim();
      if (!n) continue;
      const slug = collectionPathSegmentFromName(n);
      if (slug && !bySlug.has(slug)) bySlug.set(slug, n);
    }
    return [...bySlug.entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  }, [products]);

  const facetMainCategories = useMemo(() => {
    if (menuCategories.length > 0) {
      return menuCategories.map((c) => c.key);
    }
    const acc = new Set<string>();
    for (const p of products) if (p.mainCategory?.trim()) acc.add(p.mainCategory.trim());
    return [...acc].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
  }, [menuCategories, products]);

  const facetSubCategories = useMemo(() => {
    if (menuCategories.length > 0 && mainCategory) {
      const cat = menuCategories.find((c) => c.key === mainCategory);
      return (cat?.subcategories ?? []).map((s) => s.key);
    }
    const acc = new Set<string>();
    for (const p of products) {
      if (mainCategory && p.mainCategory !== mainCategory) continue;
      if (p.subCategory?.trim()) acc.add(p.subCategory.trim());
    }
    return [...acc].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
  }, [menuCategories, products, mainCategory]);

  const mainCategoryLabel = (key: string) =>
    menuCategories.find((c) => c.key === key)?.label ?? mainCategoryLabelFr(key);

  const subCategoryLabel = (key: string) => {
    if (mainCategory) {
      const sub = menuCategories.find((c) => c.key === mainCategory)?.subcategories.find((s) => s.key === key);
      if (sub?.label) return sub.label;
    }
    for (const cat of menuCategories) {
      const sub = cat.subcategories.find((s) => s.key === key);
      if (sub?.label) return sub.label;
    }
    return subCategoryLabelFr(key);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minN = priceMin.trim() ? Number(priceMin) : null;
    const maxN = priceMax.trim() ? Number(priceMax) : null;
    const out = products.filter((p) => {
      if (q) {
        const hay = `${p.title} ${p.sku} ${p.mainCategory} ${p.subCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (mainCategory && p.mainCategory !== mainCategory) return false;
      if (subCategory && p.subCategory !== subCategory) return false;
      if (!hasSizeMatch(p, size)) return false;
      if (color) {
        const hasColor = (p.colors ?? []).some((c) => c.trim().toLowerCase() === color.trim().toLowerCase());
        if (!hasColor) return false;
      }
      if (collectionSlug) {
        const n = p.collection?.name;
        if (!n || collectionPathSegmentFromName(n) !== collectionSlug) return false;
      }
      const pr = effectivePrice(p);
      if (minN != null && Number.isFinite(minN) && pr < minN) return false;
      if (maxN != null && Number.isFinite(maxN) && pr > maxN) return false;
      return true;
    });
    return sortProducts(out, sortMode);
  }, [products, query, mainCategory, subCategory, size, color, collectionSlug, priceMin, priceMax, sortMode]);

  return (
    <>
      <div className="mb-4 overflow-x-auto rounded-xl border border-zinc-200 bg-white p-3 pb-2">
        <div className="flex min-w-max items-end gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Recherche"
            className="h-[44px] w-[min(100%,10rem)] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-semibold text-zinc-900"
          />

          <label>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Catégorie</span>
            <select
              value={mainCategory}
              onChange={(e) => {
                setMainCategory(e.target.value);
                setSubCategory("");
              }}
              className="mt-1 h-[44px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
            >
              <option value="">Tous</option>
              {facetMainCategories.map((c) => (
                <option key={c} value={c}>
                  {mainCategoryLabel(c)}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Sous-catégorie</span>
            <select
              value={subCategory}
              onChange={(e) => setSubCategory(e.target.value)}
              disabled={!mainCategory}
              className="mt-1 h-[44px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Tous</option>
              {facetSubCategories.map((c) => (
                <option key={c} value={c}>
                  {subCategoryLabel(c)}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Taille</span>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="mt-1 h-[44px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
            >
              <option value="">Toutes</option>
              {facetSizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Couleur</span>
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="mt-1 h-[44px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
            >
              <option value="">Toutes</option>
              {facetColors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Collection</span>
            <select
              value={collectionSlug}
              onChange={(e) => setCollectionSlug(e.target.value)}
              className="mt-1 h-[44px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
            >
              <option value="">Toutes</option>
              {facetCollections.map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Prix (TND)</span>
            <div className="mt-1 flex gap-2">
              <input
                type="number"
                min={0}
                step="1"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                placeholder="Min"
                className="h-[44px] w-20 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
              />
              <input
                type="number"
                min={0}
                step="1"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                placeholder="Max"
                className="h-[44px] w-20 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
              />
            </div>
          </label>

          <label className="ml-auto min-w-[10.5rem]">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Classer par</span>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="mt-1 h-[44px] w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-bold text-zinc-900"
            >
              {(Object.keys(SORT_LABELS) as SortMode[]).map((k) => (
                <option key={k} value={k}>
                  {SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:grid-cols-3 lg:grid-cols-4">
        {filtered.map((p) => (
          <ProductCard key={p.sku} product={p as ProductCardProduct} />
        ))}
      </div>
    </>
  );
}
