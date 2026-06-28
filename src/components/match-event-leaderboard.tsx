import type { MatchEventLeaderRow } from "../lib/match-events-api";

type Props = {
  leaders: MatchEventLeaderRow[];
  variant?: "dark" | "light";
};

const rankBadge = (i: number, variant: "dark" | "light") => {
  if (i === 0) return "bg-gradient-to-br from-[#d4af37] to-[#9a7328] text-black";
  if (i === 1)
    return variant === "dark"
      ? "bg-gradient-to-br from-zinc-300 to-zinc-400 text-zinc-900"
      : "bg-gradient-to-br from-zinc-200 to-zinc-300 text-zinc-900";
  if (i === 2)
    return variant === "dark"
      ? "bg-gradient-to-br from-[#b87333] to-[#8a5220] text-white"
      : "bg-gradient-to-br from-[#c9955a] to-[#9a6328] text-white";
  return variant === "dark"
    ? "border border-white/15 bg-white/[0.08] text-zinc-200"
    : "border border-zinc-200 bg-zinc-50 text-zinc-700";
};

export function MatchEventLeaderboard({ leaders, variant = "dark" }: Props) {
  const isDark = variant === "dark";

  if (leaders.length === 0) {
    return (
      <div
        className={
          isDark
            ? "rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-12 text-center text-sm text-zinc-400"
            : "rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-10 text-center text-sm text-zinc-500"
        }
      >
        Le classement s&apos;affichera dès les premiers achats éligibles.
      </div>
    );
  }

  return (
    <div
      className={
        isDark
          ? "overflow-x-auto rounded-2xl border border-white/[0.1] bg-white/[0.03] shadow-xl shadow-black/40"
          : "overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-sm"
      }
    >
      <table className="w-full min-w-[480px] border-collapse text-left text-sm">
        <thead>
          <tr
            className={
              isDark
                ? "border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#d4af37]/90"
                : "border-b border-zinc-200 text-[11px] font-bold uppercase tracking-wider text-[#8b5e00]"
            }
          >
            <th className="px-4 py-4 pl-5 md:px-6">Rang</th>
            <th className="px-4 py-4 md:px-6">Supporter</th>
            <th className="hidden px-4 py-4 text-right sm:table-cell md:px-6">Commandes</th>
            <th className="px-4 py-4 pr-5 text-right md:px-6">Points</th>
          </tr>
        </thead>
        <tbody>
          {leaders.map((row, i) => (
            <tr
              key={`${row.name}-${row.rank}`}
              className={
                isDark
                  ? "border-b border-white/[0.06] transition hover:bg-white/[0.04] last:border-0"
                  : "border-b border-zinc-100 transition hover:bg-zinc-50 last:border-0"
              }
            >
              <td className="px-4 py-3.5 pl-5 align-middle md:px-6">
                <span
                  className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-xs font-black tabular-nums ${rankBadge(i, variant)}`}
                >
                  {row.rank}
                </span>
              </td>
              <td
                className={`max-w-[200px] px-4 py-3.5 font-semibold md:max-w-none md:px-6 ${
                  isDark ? "text-white" : "text-zinc-900"
                }`}
              >
                <span className="line-clamp-2 md:line-clamp-none">{row.name}</span>
                <span
                  className={`mt-1 block text-[11px] font-normal sm:hidden ${
                    isDark ? "text-zinc-500" : "text-zinc-500"
                  }`}
                >
                  {row.orderCount} cmd · {row.points} pts
                </span>
              </td>
              <td
                className={`hidden px-4 py-3.5 text-right tabular-nums sm:table-cell md:px-6 ${
                  isDark ? "text-zinc-300" : "text-zinc-600"
                }`}
              >
                {row.orderCount}
              </td>
              <td
                className={`px-4 py-3.5 pr-5 text-right font-semibold tabular-nums md:px-6 ${
                  isDark ? "text-[#d4af37]" : "text-[#9a7328]"
                }`}
              >
                {row.points}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
