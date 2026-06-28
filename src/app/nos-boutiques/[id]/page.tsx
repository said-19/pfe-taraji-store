"use client";

import Link from "next/link";
import { tarajiCtaClass } from "../../../lib/taraji-cta";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { boutiqueDirectionsUrl, boutiqueEmbedSrc } from "../../../lib/boutique-maps";
import { boutiqueImageSrc, fetchSiteFooter, type BoutiqueLocation } from "../../../lib/site-api";
import { SitePageHero } from "../../../components/site-page-hero";

function normalizeBoutiquesList(raw: unknown): BoutiqueLocation[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    const vals = Object.values(raw as Record<string, unknown>);
    if (vals.length && vals.every((v) => v && typeof v === "object")) {
      return vals as BoutiqueLocation[];
    }
  }
  return [];
}

export default function NosBoutiqueDetailPage() {
  const params = useParams();
  const rawId = typeof params.id === "string" ? params.id : "";
  const id = useMemo(() => {
    try {
      return decodeURIComponent(rawId);
    } catch {
      return rawId;
    }
  }, [rawId]);

  const [boutique, setBoutique] = useState<BoutiqueLocation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setBoutique(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetchSiteFooter()
      .then((f) => {
        const list = normalizeBoutiquesList(f.boutiques);
        const found = list.find((b) => b.id === id) ?? null;
        setBoutique(found);
      })
      .catch(() => setBoutique(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-[#f8f8fa] text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        Chargement…
      </div>
    );
  }

  if (!boutique) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-white">Boutique introuvable</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Ce point de vente n&apos;existe pas ou n&apos;est plus publié.
        </p>
        <Link
          href="/nos-boutiques"
          className="mt-6 inline-block text-sm font-semibold text-[#b45309] underline"
        >
          ← Toutes nos boutiques
        </Link>
      </div>
    );
  }

  const b = boutique;
  const img = b.imageUrl?.trim() ? boutiqueImageSrc(b.imageUrl) : "";
  const embed = boutiqueEmbedSrc(b);
  const dir = boutiqueDirectionsUrl(b);

  return (
    <div className="min-h-screen bg-[#f8f8fa] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <SitePageHero
        title={b.name}
        breadcrumbs={[
          { label: "Accueil", href: "/" },
          { label: "Nos boutiques", href: "/nos-boutiques" },
          { label: b.name },
        ]}
      />

      <div className="mx-auto max-w-3xl px-4 pb-14 pt-8 md:pt-10">
      <article className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900/50">
        <div className="relative aspect-[16/9] w-full bg-zinc-100 dark:bg-zinc-800">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt={b.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full min-h-[200px] items-center justify-center text-sm text-zinc-400">
              Photo à venir
            </div>
          )}
        </div>

        <div className="p-6 md:p-8">
          <section className="mt-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Adresse</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {b.address?.trim() ? b.address : "—"}
            </p>
          </section>

          <section className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Horaires</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {b.hours?.trim() ? b.hours : "—"}
            </p>
          </section>

          <div className="mt-8 flex flex-wrap gap-3">
            {dir ? (
              <a
                href={dir}
                target="_blank"
                rel="noopener noreferrer"
                className={tarajiCtaClass("md")}
              >
                Obtenir l&apos;itinéraire
              </a>
            ) : null}
            <Link
              href="/nos-boutiques"
              className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-5 py-3 text-sm font-semibold text-zinc-700 transition hover:border-[#d4af37] dark:border-zinc-600 dark:text-zinc-200"
            >
              ← Toutes les boutiques
            </Link>
          </div>

          {embed ? (
            <section className="mt-10">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-500">Carte</h2>
              <div className="aspect-video w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700">
                <iframe
                  title={`Carte ${b.name}`}
                  src={embed}
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </section>
          ) : null}
        </div>
      </article>
      </div>
    </div>
  );
}
