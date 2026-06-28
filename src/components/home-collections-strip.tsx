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

/**
 * Bandeau accueil type vitrine : cartes image pleine hauteur + nom centré (collections Mongo admin).
 */
export function HomeCollectionsStrip({ collections }: Props) {
  const visible = collections.filter((c) => c.slug?.trim());
  if (visible.length === 0) return null;

  return (
    <section
      className="border-y border-white/[0.06] bg-black py-12 text-white md:py-16"
      aria-label="Collections"
    >
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-8 md:mb-10">
          <span
            className="inline-block h-1 w-12 rounded-full bg-gradient-to-r from-[#d4af37] to-[#9a7328]"
            aria-hidden
          />
          <h2 className="font-taraji-display mt-3 text-2xl uppercase tracking-[0.12em] text-white md:text-3xl">
            Collections
          </h2>
        </div>

        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((c) => {
            const src = coverSrc(c.imageUrl);
            const href = `/collection/${encodeURIComponent(c.slug)}`;
            return (
              <li key={c.slug} className="min-w-0">
                <Link
                  href={href}
                  className="group relative block overflow-hidden rounded-none border border-white/[0.08] bg-black/40 shadow-lg shadow-black/40 ring-1 ring-white/[0.04] transition hover:border-[#d4af37]/40 hover:ring-[#d4af37]/20"
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt=""
                      className="block h-auto w-full object-contain transition duration-500 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div
                      className="h-[220px] w-full bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-900"
                      aria-hidden
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20 transition group-hover:from-black/65 group-hover:via-black/30"
                    aria-hidden
                  />
                  <div className="absolute inset-0 flex items-center justify-center p-3 text-center">
                    <span className="font-taraji-display text-base font-bold uppercase leading-tight tracking-wide text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:text-lg md:text-xl">
                      {c.name}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 text-center md:text-left">
          <Link
            href="/collections"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#d4af37] transition hover:text-[#e6c876]"
          >
            Toutes les collections
            <span aria-hidden>→</span>
          </Link>
        </p>
      </div>
    </section>
  );
}
