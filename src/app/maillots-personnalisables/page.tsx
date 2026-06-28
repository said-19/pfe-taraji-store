import Link from "next/link";
import { FilterableProductGrid } from "../../components/filterable-product-grid";
import { SitePageHero } from "../../components/site-page-hero";
import { isFlocageOfferedToClient } from "../../lib/jersey-flocage";
import type { PublicProduct } from "../../lib/products-api";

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

function isAllowedProduct(p: PublicProduct): boolean {
  return isFlocageOfferedToClient(p);
}

export default async function MaillotsPersonnalisablesPage() {
  const products = await loadProducts();
  const rows = products.filter(isAllowedProduct);
  const countLabel =
    rows.length === 0 ? "Aucun article" : rows.length === 1 ? "1 article" : `${rows.length} articles`;

  const breadcrumbs = [
    { label: "Accueil", href: "/" },
    { label: "Catalogue", href: "/catalogue" },
    { label: "Maillots personnalisables" },
  ];

  return (
    <div className="min-h-screen bg-[#f6f6f8] pb-20 text-zinc-900">
      <SitePageHero
        tone="dark"
        title="Personnaliser mon maillot"
        breadcrumbs={breadcrumbs}
        subtitle={countLabel}
      />

      <section className="mx-auto mt-6 max-w-7xl px-4 md:mt-8">
        {rows.length ? (
          <div className="rounded-2xl border border-zinc-200 bg-white/95 p-4 shadow-[0_20px_50px_-32px_rgba(0,0,0,0.45)] md:p-6">
            <FilterableProductGrid products={rows} />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-16 text-center">
            <p className="text-sm font-medium text-zinc-700">
              Aucun maillot personnalisable disponible actuellement.
            </p>
            <Link href="/catalogue" className="mt-4 inline-block text-sm font-semibold text-[#b91c1c] underline">
              Voir tout le catalogue
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
