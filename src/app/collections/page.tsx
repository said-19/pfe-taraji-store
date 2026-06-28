import { PublicCollectionsGrid } from "../../components/public-collections-grid";
import { SitePageHero } from "../../components/site-page-hero";
import type { PublicCollectionSummary } from "../../lib/site-api";

export const dynamic = "force-dynamic";

async function loadCollections(): Promise<PublicCollectionSummary[]> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";
  const urls = [`${base}/site/collections`, `${base}/collections`];
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      const data = (await res.json()) as unknown;
      if (Array.isArray(data)) return data as PublicCollectionSummary[];
    } catch {
      /* essai suivant */
    }
  }
  return [];
}

export default async function CollectionsIndexPage() {
  const collections = await loadCollections();
  const countLabel =
    collections.length === 0
      ? "Aucune collection"
      : collections.length === 1
        ? "1 collection"
        : `${collections.length} collections`;

  return (
    <div className="min-h-screen bg-[#f6f6f8] text-zinc-900">
      <SitePageHero
        tone="dark"
        title="Collections"
        breadcrumbs={[{ label: "Accueil", href: "/" }, { label: "Collections" }]}
        subtitle={countLabel}
      />

      <section
        className="border-b border-zinc-200 py-12 md:py-16 dark:border-zinc-800"
        aria-label="Collections"
      >
        <div className="mx-auto max-w-7xl px-4">
          <PublicCollectionsGrid collections={collections} />
        </div>
      </section>
    </div>
  );
}
