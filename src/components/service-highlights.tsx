const ITEMS = [
  {
    title: "Commander et payer plus tard",
    body: "Commandez maintenant en ligne et payez plus tard à la livraison.",
    icon: "card",
  },
  {
    title: "Service client",
    body: "Le service téléphonique en ligne est disponible du lundi au vendredi de 8h à 17h.",
    icon: "cart",
  },
  {
    title: "Échange sous 6 jours",
    body: "Les échanges n’ont jamais été aussi simples chez Taraji Store.",
    icon: "swap",
  },
  {
    title: "Service après-vente garanti",
    body: "Nous offrons un service après-vente personnalisé et de qualité.",
    icon: "support",
  },
] as const;

/** Icônes ligne/duotone, plus lisibles et homogènes. */
function Icon({ name }: { name: (typeof ITEMS)[number]["icon"] }) {
  const tile =
    "relative flex h-[4.75rem] w-[4.75rem] items-center justify-center rounded-2xl bg-gradient-to-br from-white to-zinc-100 shadow-[0_8px_30px_rgba(0,0,0,0.06)] ring-1 ring-zinc-200/80 before:absolute before:inset-0 before:rounded-2xl before:bg-gradient-to-br before:from-[#d4af37]/15 before:to-transparent before:opacity-80";
  switch (name) {
    case "card":
      return (
        <div className={tile} aria-hidden>
          <svg className="relative h-9 w-9" viewBox="0 0 32 32" fill="none">
            <rect x="5.5" y="8.5" width="21" height="15" rx="3" fill="#fff" stroke="#111827" strokeWidth="1.8" />
            <path d="M8.5 14h15" stroke="#b91c1c" strokeWidth="2" strokeLinecap="round" />
            <rect x="9" y="17.5" width="7.5" height="2.3" rx="1.15" fill="#d4af37" />
            <circle cx="23.5" cy="19" r="1.2" fill="#111827" />
          </svg>
        </div>
      );
    case "cart":
      return (
        <div className={tile} aria-hidden>
          <svg className="relative h-9 w-9" viewBox="0 0 32 32" fill="none">
            <path
              d="M6.5 10h3l2.2 10.5h10.8l2-7.2H10.2"
              stroke="#111827"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="24" r="1.8" fill="#b91c1c" />
            <circle cx="22" cy="24" r="1.8" fill="#b91c1c" />
            <path d="M13 13.5h8.2" stroke="#d4af37" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      );
    case "swap":
      return (
        <div className={tile} aria-hidden>
          <svg className="relative h-9 w-9" viewBox="0 0 32 32" fill="none">
            <path
              d="M8 12.5h11m0 0-2.6-2.6M19 12.5l-2.6 2.6M24 19.5H13m0 0 2.6-2.6M13 19.5l2.6 2.6"
              stroke="#111827"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="6.5" y="8.5" width="19" height="15" rx="4" stroke="#d4af37" strokeWidth="1.4" />
          </svg>
        </div>
      );
    default:
      return (
        <div className={tile} aria-hidden>
          <svg className="relative h-9 w-9" viewBox="0 0 32 32" fill="none">
            <path
              d="M16 6.8l8 3v6.8c0 4.7-3 8.7-8 10.8-5-2.1-8-6.1-8-10.8V9.8l8-3z"
              fill="#fff"
              stroke="#111827"
              strokeWidth="1.8"
            />
            <path d="M12.8 16.2l2.2 2.2 4.5-4.6" stroke="#b91c1c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M10.8 11.8h10.4" stroke="#d4af37" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      );
  }
}

type Props = {
  className?: string;
};

export function ServiceHighlights({ className = "" }: Props) {
  return (
    <section
      className={`border-t border-zinc-200 bg-gradient-to-b from-white via-zinc-50/80 to-white py-16 md:py-20 ${className}`}
    >
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-12 text-center">
          <span className="inline-block h-1 w-14 rounded-full bg-gradient-to-r from-[#b91c1c] to-[#d4af37]" aria-hidden />
          <h2 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900 md:text-3xl">
            Pourquoi commander sur{" "}
            <span className="text-[#b91c1c]">Taraji Store</span>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-zinc-600">
            <span className="font-medium text-zinc-800">Transparence, service et qualité</span> — les mêmes
            promesses, une présentation pensée pour le web.
          </p>
        </div>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {ITEMS.map((item) => (
            <article
              key={item.title}
              className="group relative flex flex-col items-center overflow-hidden rounded-3xl border border-zinc-100 bg-white p-8 text-center shadow-[0_4px_24px_rgba(0,0,0,0.04)] transition duration-300 hover:-translate-y-1 hover:border-[#d4af37]/25 hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)] md:p-8"
            >
              <div className="mb-6 transition duration-300 group-hover:scale-[1.08]">
                <Icon name={item.icon} />
              </div>
              <h3 className="text-xs font-bold uppercase leading-snug tracking-wide text-zinc-900 md:text-sm">
                {item.icon === "card" ? (
                  <>
                    <span className="text-[#b91c1c]">Commander</span>
                    {" et payer plus tard"}
                  </>
                ) : item.icon === "cart" ? (
                  <>
                    <span className="text-[#b91c1c]">Service</span>
                    {" client"}
                  </>
                ) : item.icon === "swap" ? (
                  <>
                    {"Échange "}
                    <span className="text-[#b91c1c]">sous 6 jours</span>
                  </>
                ) : (
                  <>
                    Service <span className="text-[#b91c1c]">après-vente</span> garanti
                  </>
                )}
              </h3>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-zinc-600">{item.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
