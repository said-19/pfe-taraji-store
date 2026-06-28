import { Suspense } from "react";
import { CatalogueBrowser } from "../../components/catalogue-browser";
import {
  buildCatalogueAnchorRows,
  buildCatalogueAnchorRowsFromMenu,
  mergeCatalogueAnchorRows,
} from "../../lib/catalogue-anchors";
import type { ProductsMenuResponse, PublicProduct } from "../../lib/products-api";

export const dynamic = "force-dynamic";

async function loadProducts(): Promise<PublicProduct[]> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}/products`, { cache: "no-store" });
    if (!res.ok) return [];
    return (await res.json()) as PublicProduct[];
  } catch {
    return [];
  }
}

async function loadMenu(): Promise<ProductsMenuResponse | null> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}/products/menu`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as ProductsMenuResponse;
  } catch {
    return null;
  }
}

function CatalogueFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center bg-zinc-50 text-sm text-zinc-500">
      Chargement du catalogue…
    </div>
  );
}

export default async function CataloguePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const products = await loadProducts();
  const menu = await loadMenu();
  const anchorRows = mergeCatalogueAnchorRows(
    buildCatalogueAnchorRowsFromMenu(menu?.categories ?? []),
    buildCatalogueAnchorRows(products),
  );

  const sp = searchParams ? await searchParams : {};
  const mv = sp.meilleures;
  const fv = sp.featured;
  const wantMeilleures =
    mv === "1" ||
    mv === "true" ||
    (Array.isArray(mv) && mv.some((x) => x === "1" || x === "true"));
  const wantFeatured =
    fv === "1" ||
    fv === "true" ||
    (Array.isArray(fv) && fv.some((x) => x === "1" || x === "true"));

  let bestsellerSkus: string[] | undefined;
  if (wantMeilleures) {
    const base =
      process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";
    try {
      const res = await fetch(`${base}/site/bestsellers`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as Array<{ sku?: string }>;
        if (Array.isArray(data)) {
          bestsellerSkus = data.map((p) => p.sku).filter((s): s is string => typeof s === "string" && !!s.trim());
        }
      }
    } catch {
      bestsellerSkus = [];
    }
  }

  let featuredSkus: string[] | undefined;
  if (wantFeatured) {
    const base =
      process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";
    try {
      const res = await fetch(`${base}/site/layout`, { cache: "no-store" });
      if (res.ok) {
        try {
          const data = (await res.json()) as { homeFeaturedSkus?: unknown };
          if (Array.isArray(data.homeFeaturedSkus)) {
            featuredSkus = data.homeFeaturedSkus.filter(
              (s): s is string => typeof s === "string" && !!s.trim(),
            );
          } else {
            featuredSkus = [];
          }
        } catch {
          featuredSkus = [];
        }
      }
    } catch {
      featuredSkus = [];
    }
  }

  return (
    <Suspense fallback={<CatalogueFallback />}>
      <CatalogueBrowser
        products={products}
        anchorRows={anchorRows}
        bestsellerSkus={bestsellerSkus}
        featuredSkus={featuredSkus}
      />
    </Suspense>
  );
}
