"use client";

import Link from "next/link";
import { TarajiCtaLink } from "../../components/taraji-cta-button";
import { tarajiCtaClass } from "../../lib/taraji-cta";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { boutiqueDirectionsUrl, boutiqueEmbedSrc } from "../../lib/boutique-maps";
import { boutiqueImageSrc, fetchSiteFooter, type BoutiqueLocation } from "../../lib/site-api";
import { SitePageHero } from "../../components/site-page-hero";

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

export default function NosBoutiquesPage() {
  const pathname = usePathname();
  const [boutiques, setBoutiques] = useState<BoutiqueLocation[]>([]);

  const load = useCallback(() => {
    void fetchSiteFooter()
      .then((f) => setBoutiques(normalizeBoutiquesList(f.boutiques)))
      .catch(() => setBoutiques([]));
  }, []);

  useEffect(() => {
    load();
  }, [load, pathname]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [load]);

  return (
    <div className="min-h-screen bg-[#f8f8fa] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <SitePageHero
        title="Nos boutiques"
        breadcrumbs={[{ label: "Accueil", href: "/" }, { label: "Nos boutiques" }]}
      />
      <div className="mx-auto max-w-5xl px-4 pb-14 pt-8 md:pt-10">
      <p className="mb-8 text-sm text-zinc-600 dark:text-zinc-400">
        Retrouvez nos points de vente et horaires.
      </p>

      {boutiques.length === 0 ? (
        <p className="mt-10 text-center text-zinc-500">
          Aucune boutique n&apos;est encore renseignée. L&apos;administrateur peut les ajouter dans
          l&apos;administration — Pied de page site.
        </p>
      ) : (
        <ul className="mt-10 space-y-12">
          {boutiques.map((b, i) => {
            const embed = boutiqueEmbedSrc(b);
            const dir = boutiqueDirectionsUrl(b);
            return (
              <li
                key={b.id ?? `${b.name}-${i}`}
                className="grid gap-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/40 md:grid-cols-2"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  {b.imageUrl?.trim() ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={boutiqueImageSrc(b.imageUrl)}
                      alt={b.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-zinc-400">
                      Image à définir
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-zinc-900 dark:text-white">{b.name}</h2>
                  <p className="mt-3 whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">
                    {b.address?.trim() ? b.address : "—"}
                  </p>
                  <p className="mt-4 text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Horaires
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-400">
                    {b.hours?.trim() ? b.hours : "—"}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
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
                  </div>
                </div>
                {embed ? (
                  <div className="md:col-span-2">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Carte
                    </p>
                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700">
                      <iframe
                        title={`Carte ${b.name}`}
                        src={embed}
                        className="h-full w-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  </div>
                ) : b.mapEmbedUrl?.trim() && !embed ? (
                  <div className="md:col-span-2 rounded-xl border border-amber-200/80 bg-amber-50/90 p-4 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                    <p className="font-medium">
                      Le lien carte n&apos;est pas un lien d&apos;intégration (embed). Utilisez « Partager →
                      Intégrer une carte » dans Google Maps pour l&apos;iframe, ou laissez seulement l&apos;adresse
                      pour l&apos;itinéraire.
                    </p>
                    {dir ? (
                      <a
                        href={dir}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-block font-semibold text-amber-900 underline dark:text-amber-200"
                      >
                        Ouvrir dans Google Maps
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      </div>
    </div>
  );
}
