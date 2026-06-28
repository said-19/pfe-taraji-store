"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchSiteLegal } from "../lib/site-api";
import { formatLegalNumberedSectionsHtml } from "../lib/legal-html-format";
import { SitePageHero } from "./site-page-hero";

type Variant = "cgv" | "confidentialite" | "livraison";

function breadcrumbsFor(variant: Variant) {
  const home = { label: "Accueil", href: "/" };
  if (variant === "cgv") return [home, { label: "Conditions générales" }];
  if (variant === "confidentialite")
    return [home, { label: "Politique de confidentialité" }];
  return [home, { label: "Livraison" }];
}

export function LegalHtmlPage({ variant, title }: { variant: Variant; title: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const breadcrumbs = breadcrumbsFor(variant);

  const displayHtml = useMemo(() => {
    if (html == null) return null;
    if (variant === "livraison") return html;
    return formatLegalNumberedSectionsHtml(html);
  }, [html, variant]);

  useEffect(() => {
    void fetchSiteLegal()
      .then((data) => {
        const h =
          variant === "cgv"
            ? data.cgv
            : variant === "confidentialite"
              ? data.confidentialite
              : data.livraison;
        setHtml(h);
      })
      .catch(() => setErr(true));
  }, [variant]);

  if (err) {
    return (
      <div className="min-h-screen bg-[#f8f8fa] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <SitePageHero title={title} breadcrumbs={breadcrumbs} />
        <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600 dark:text-red-400">
          Impossible de charger cette page. Réessayez plus tard.
        </div>
      </div>
    );
  }

  if (html == null) {
    return (
      <div className="min-h-screen bg-[#f8f8fa] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <SitePageHero title={title} breadcrumbs={breadcrumbs} />
        <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-zinc-500 dark:text-zinc-400">
          Chargement…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-100 via-white to-zinc-100 pb-16 text-zinc-900 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 dark:text-zinc-100">
      <SitePageHero title={title} breadcrumbs={breadcrumbs} />
      <div className="mx-auto max-w-5xl px-4 pb-12 pt-8 md:pt-10">
        <article className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-8 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.04] dark:border-zinc-800 dark:bg-zinc-900/85 dark:ring-white/[0.06] md:px-10 md:py-10">
          <div className="mb-6 flex items-center gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-700">
            <span
              className="inline-block h-1.5 w-10 rounded-full bg-gradient-to-r from-[#b91c1c] to-[#d4af37]"
              aria-hidden
            />
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">Informations légales</p>
          </div>
          <div
            className="legal-prose max-w-none text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 [&_a]:font-semibold [&_a]:text-[#b45309] [&_a]:underline [&_a]:underline-offset-2 [&_a]:transition hover:[&_a]:text-[#d4af37] dark:[&_a]:text-[#d4af37] dark:hover:[&_a]:text-[#e8d48b] [&_h2]:mt-10 [&_h2]:border-b [&_h2]:border-zinc-200 [&_h2]:pb-2 [&_h2]:text-base [&_h2]:font-bold [&_h2]:uppercase [&_h2]:tracking-wide [&_h2]:text-zinc-900 dark:[&_h2]:border-zinc-700 dark:[&_h2]:text-zinc-50 [&_h3]:mt-8 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-zinc-900 dark:[&_h3]:text-zinc-100 [&_li]:mb-1.5 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-4 [&_strong]:text-zinc-900 dark:[&_strong]:text-zinc-100 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6"
            dangerouslySetInnerHTML={{ __html: displayHtml ?? "" }}
          />
        </article>
      </div>
    </div>
  );
}
