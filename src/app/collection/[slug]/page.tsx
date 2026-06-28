import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogueBrowser } from "../../../components/catalogue-browser";
import { SitePageHero } from "../../../components/site-page-hero";
import { buildCatalogueAnchorRows, buildCatalogueAnchorRowsFromMenu, mergeCatalogueAnchorRows } from "../../../lib/catalogue-anchors";
import type { ProductsMenuResponse } from "../../../lib/products-api";
import type { PublicCollection } from "../../../lib/site-api";

async function load(slug: string): Promise<PublicCollection | null> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}/collections/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicCollection;
  } catch {
    return null;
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

export default async function CollectionPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const data = await load(slug);
  if (!data) notFound();
  const menu = await loadMenu();
  const anchorRows = mergeCatalogueAnchorRows(
    buildCatalogueAnchorRowsFromMenu(menu?.categories ?? []),
    buildCatalogueAnchorRows(data.products),
  );

  const n = data.products.length;

  const countLabel = n === 0 ? "Aucun produit" : n === 1 ? "1 article" : `${n} articles`;

  return (
    <div className="min-h-screen bg-[#f6f6f8] text-zinc-900">
      <SitePageHero
        tone="dark"
        title={data.name}
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "Collections", href: "/collections" },
          { label: data.name },
        ]}
        subtitle={countLabel}
      />

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 md:pt-8">
        {data.description?.trim() ? (
          <p className="mb-8 max-w-3xl text-sm leading-relaxed text-zinc-600 md:text-base">{data.description}</p>
        ) : null}

        {n === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-16 text-center">
            <p className="text-zinc-600">Aucun produit dans cette collection.</p>
            <Link href="/collections" className="mt-5 inline-block text-sm font-semibold text-[#b91c1c] underline">
              Autres collections
            </Link>
          </div>
        ) : (
          <CatalogueBrowser
            embedInCollection
            products={data.products}
            anchorRows={anchorRows}
          />
        )}
      </div>
    </div>
  );
}
