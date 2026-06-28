/** Chiffres / repères club — lisible et moderne */
export function HomeClubStatsStrip() {
  return (
    <section className="border-b border-zinc-200 bg-white py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { k: "1919", l: "Année de fondation", d: "Histoire & tradition" },
            { k: "100%", l: "Boutique dédiée", d: "À l’image du club" },
            { k: "24/7", l: "Commande en ligne", d: "Quand vous voulez" },
          ].map((x) => (
            <div
              key={x.k}
              className="relative overflow-hidden rounded-2xl border border-zinc-100 bg-gradient-to-br from-zinc-50 to-white p-6 text-center shadow-sm"
            >
              <div
                className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#d4af37]/10"
                aria-hidden
              />
              <p className="font-taraji-display text-4xl uppercase tracking-wide text-zinc-950 md:text-5xl">{x.k}</p>
              <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#b91c1c]">{x.l}</p>
              <p className="mt-1 text-sm text-zinc-600">{x.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Bloc livraison / confiance visuelle */
export function HomeDeliveryHighlight() {
  return (
    <section className="bg-[#fafafa] py-12 md:py-14">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-8 px-4 md:flex-row md:justify-between">
        <div className="flex max-w-md items-start gap-4">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-black text-[#d4af37]"
            aria-hidden
          >
            <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 7h11v10H3V7zM14 10h4l3 3v4h-7V10z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="7.5" cy="18" r="1.5" fill="currentColor" />
              <circle cx="17" cy="18" r="1.5" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h3 className="font-taraji-display text-2xl uppercase tracking-wide text-zinc-900">
              <span className="text-[#b91c1c]">Livraison</span> au choix
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-zinc-600">
              Options adaptées à votre zone. Paiement à la livraison ou en ligne.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          <span className="rounded-full border border-zinc-200 bg-white px-4 py-2">Stock mis à jour</span>
          <span className="rounded-full border border-zinc-200 bg-white px-4 py-2">Échanges 6 jours</span>
          <span className="rounded-full border border-zinc-200 bg-white px-4 py-2">Support client</span>
        </div>
      </div>
    </section>
  );
}
