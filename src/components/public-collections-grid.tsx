import Link from "next/link";
import { productImageSrc } from "../lib/products-api";
import type { PublicCollectionSummary } from "../lib/site-api";

function coverSrc(path: string | undefined): string {
  const u = path?.trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("/")) return u;
  return productImageSrc(u);
}

type Props = {
  collections: PublicCollectionSummary[];
};

export function PublicCollectionsGrid({ collections }: Props) {
  if (collections.length === 0) {
    return (
      <p className="text-center text-sm text-zinc-500 md:text-left">
        Aucune collection pour le moment. Créez-en dans l&apos;espace admin (Collections), puis ajoutez des
        SKU.
      </p>
    );
  }

  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {collections.map((c) => {
        const src = coverSrc(c.imageUrl);
        return (
          <li key={c.slug}>
            <Link
              href={`/collection/${encodeURIComponent(c.slug)}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm transition hover:border-[#d4af37]/50 hover:shadow-md dark:border-zinc-700 dark:bg-zinc-900/40"
            >
              <div className="relative w-full overflow-hidden">
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={src}
                    alt=""
                    className="block h-auto w-full max-w-full align-middle"
                  />
                ) : (
                  <div className="flex min-h-[10rem] w-full items-center justify-center bg-zinc-100 px-3 py-8 text-center text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {c.name}
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col p-4 md:p-5">
                <h2 className="font-taraji-display text-lg uppercase tracking-wide text-zinc-900 dark:text-white">
                  {c.name}
                </h2>
                {c.description?.trim() ? (
                  <p className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
                    {c.description.trim()}
                  </p>
                ) : null}
                <p className="mt-auto pt-3 text-xs font-semibold uppercase tracking-wide text-[#b45309] dark:text-[#d4af37]">
                  {c.productCount} produit{c.productCount !== 1 ? "s" : ""} — Voir la collection
                  <span className="ml-1 inline transition group-hover:translate-x-0.5" aria-hidden>
                    →
                  </span>
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
