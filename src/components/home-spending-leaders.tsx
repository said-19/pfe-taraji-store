import type { SpendingLeaderRow } from "../lib/site-api";

type Props = { leaders: SpendingLeaderRow[] };

const rankBadge = (i: number) => {
  if (i === 0) return "bg-gradient-to-br from-[#d4af37] to-[#9a7328] text-black";
  if (i === 1) return "bg-gradient-to-br from-zinc-300 to-zinc-400 text-zinc-900";
  if (i === 2) return "bg-gradient-to-br from-[#b87333] to-[#8a5220] text-white";
  return "border border-white/15 bg-white/[0.08] text-zinc-200";
};

export function HomeSpendingLeaders({ leaders }: Props) {
  return (
    <section
      className="relative overflow-hidden border-y border-white/[0.08] bg-black py-14 md:py-16"
      aria-labelledby="spending-leaders-heading"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 55% 45% at 15% 30%, rgba(185,28,28,0.22), transparent), radial-gradient(ellipse 50% 40% at 90% 70%, rgba(212,175,55,0.12), transparent)",
        }}
        aria-hidden
      />
      <div className="relative mx-auto max-w-7xl px-4">
        <div className="mb-8 max-w-xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-[#d4af37]/90">Communauté</p>
          <h2
            id="spending-leaders-heading"
            className="mt-3 text-2xl font-bold tracking-tight text-white md:text-3xl"
          >
            Tableau de leadership — plus gros acheteurs
          </h2>
        </div>

        {leaders.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-12 text-center text-sm text-zinc-400">
            Le classement s&apos;affichera dès les premières commandes enregistrées.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/[0.1] bg-white/[0.03] shadow-xl shadow-black/40">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#d4af37]/90">
                  <th className="px-4 py-4 pl-5 md:px-6">Rang</th>
                  <th className="px-4 py-4 md:px-6">Client</th>
                  <th className="hidden px-4 py-4 text-right sm:table-cell md:px-6">Articles</th>
                  <th className="hidden px-4 py-4 text-right md:table-cell md:px-6">Commandes</th>
                  <th className="px-4 py-4 pr-5 text-right md:px-6">Total dépensé</th>
                </tr>
              </thead>
              <tbody>
                {leaders.map((row, i) => (
                  <tr
                    key={`${row.name}-${i}`}
                    className="border-b border-white/[0.06] transition hover:bg-white/[0.04] last:border-0"
                  >
                    <td className="px-4 py-3.5 pl-5 align-middle md:px-6">
                      <span
                        className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-xs font-black tabular-nums ${rankBadge(i)}`}
                      >
                        {i + 1}
                      </span>
                    </td>
                    <td className="max-w-[200px] px-4 py-3.5 font-semibold text-white md:max-w-none md:px-6">
                      <span className="line-clamp-2 md:line-clamp-none">{row.name}</span>
                      <span className="mt-1 block text-[11px] font-normal text-zinc-500 sm:hidden">
                        {row.totalItems} art. · {row.orderCount} cmd · {row.totalSpent.toFixed(2)} TND
                      </span>
                    </td>
                    <td className="hidden px-4 py-3.5 text-right tabular-nums text-zinc-300 sm:table-cell md:px-6">
                      {row.totalItems}
                    </td>
                    <td className="hidden px-4 py-3.5 text-right tabular-nums text-zinc-300 md:table-cell md:px-6">
                      {row.orderCount}
                    </td>
                    <td className="px-4 py-3.5 pr-5 text-right font-semibold tabular-nums text-[#d4af37] md:px-6">
                      {row.totalSpent.toFixed(2)} TND
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
