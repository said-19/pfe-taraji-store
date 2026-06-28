export type TarajiCtaSize = "sm" | "md" | "lg";

export const TARAJI_CTA_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#d4af37] to-[#b8943f] font-bold uppercase tracking-wide text-black shadow-lg shadow-[#d4af37]/20 transition hover:brightness-110 disabled:opacity-60 disabled:pointer-events-none";

const TARAJI_CTA_SIZES: Record<TarajiCtaSize, string> = {
  sm: "px-4 py-2 text-xs",
  md: "px-6 py-3 text-sm",
  lg: "px-8 py-3.5 text-sm",
};

export function tarajiCtaClass(
  size: TarajiCtaSize = "md",
  options?: { fullWidth?: boolean; className?: string },
): string {
  return [
    TARAJI_CTA_BASE,
    TARAJI_CTA_SIZES[size],
    options?.fullWidth ? "w-full" : "",
    options?.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Bouton secondaire admin (bordure or, même famille visuelle). */
export const tarajiCtaOutlineClass =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#d4af37]/55 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#9a7328] shadow-sm transition hover:border-[#d4af37] hover:bg-[#fff9e6] dark:border-[#d4af37]/45 dark:bg-zinc-950 dark:text-[#d4af37] dark:hover:bg-[#d4af37]/10";

/** Onglet / segment actif (ex. flocage joueur / nom). */
export const tarajiCtaSegmentActiveClass =
  "bg-gradient-to-r from-[#d4af37] to-[#b8943f] text-black shadow-md";

/** @deprecated Préférez `tarajiCtaClass("md")` ou `TarajiCtaLink`. */
export const clientPrimaryButtonClass = tarajiCtaClass("md");
