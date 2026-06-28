const TEMOIGNAGES = [
  {
    name: "Amine K.",
    city: "Tunis",
    text: "Maillot reçu en 48h, qualité top. Couleurs fidèles à ce qu’on voit au stade.",
  },
  {
    name: "Salma M.",
    city: "Sfax",
    text: "Site clair, paiement à la livraison rassurant. Je recommande Taraji Store.",
  },
  {
    name: "Youssef B.",
    city: "Paris",
    text: "Enfin une boutique officielle accessible depuis l’étranger. Allez l’EST.",
  },
];

export function TestimonialsSection() {
  return (
    <section className="bg-black py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-10 text-center">
          <span className="inline-block h-1 w-12 rounded-full bg-[#b91c1c]" aria-hidden />
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-zinc-100 md:text-3xl">
            Ils soutiennent le{" "}
            <span className="bg-gradient-to-r from-[#b91c1c] to-[#d4af37] bg-clip-text text-transparent">
              Blood &amp; Gold
            </span>
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Avis de supporters{" "}
            <span className="font-semibold text-[#b91c1c]">Taraji Store</span>.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {TEMOIGNAGES.map((t) => (
            <blockquote
              key={t.name}
              className="rounded-2xl border border-white/10 bg-zinc-950 p-6 shadow-sm transition hover:border-[#d4af37]/30 hover:shadow-md md:p-8"
            >
              <p className="text-sm leading-relaxed text-zinc-200">&ldquo;{t.text}&rdquo;</p>
              <footer className="mt-4 border-t border-[#d4af37]/25 pt-4">
                <cite className="not-italic">
                  <span className="font-semibold text-[#b91c1c]">{t.name}</span>
                  <span className="text-zinc-400"> — {t.city}</span>
                </cite>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
