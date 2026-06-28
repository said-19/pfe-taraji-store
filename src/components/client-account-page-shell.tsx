import Link from "next/link";
import type { ReactNode } from "react";

/** Même enveloppe que les pages espace client (invité, chargement plein écran). */
export const clientAccountPageOuterClass =
  "min-h-screen bg-gradient-to-b from-zinc-100 via-white to-zinc-100 px-4 pb-12 pt-8 font-sans text-zinc-900 sm:px-6 md:px-10 md:pb-16 md:pt-12 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 dark:text-zinc-100";

/** Carte centrée pour les écrans « connectez-vous ». */
export const clientAccountGuestCardClass =
  "mx-auto max-w-md rounded-2xl border border-zinc-200/90 bg-white p-8 text-center shadow-lg shadow-zinc-200/40 dark:border-zinc-700 dark:bg-zinc-900/60 dark:shadow-black/30";

export const clientAccountGuestTitleClass =
  "text-2xl font-bold leading-tight tracking-tight text-zinc-900 dark:text-white md:text-3xl";

export const clientAccountGuestLeadClass =
  "mt-3 mx-auto max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 md:text-[15px]";

export const clientAccountFullScreenLoadingClass =
  "flex min-h-screen items-center justify-center bg-gradient-to-b from-zinc-100 via-white to-zinc-100 px-4 font-sans text-sm text-zinc-500 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 dark:text-zinc-400";

export const clientAccountSectionClass =
  "rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-sm shadow-zinc-200/30 dark:border-zinc-700/80 dark:bg-zinc-900/50 dark:shadow-black/20 sm:p-8";

export { clientPrimaryButtonClass } from "../lib/taraji-cta";

export const clientSecondaryLinkClass =
  "text-sm font-semibold text-[#9a7328] underline-offset-4 transition hover:text-[#7a5a1a] hover:underline dark:text-[#d4af37] dark:hover:text-[#e8c96a]";

export const clientEmptyStateClass =
  "rounded-2xl border border-dashed border-zinc-300/90 bg-gradient-to-br from-zinc-50 to-white px-6 py-14 text-center dark:border-zinc-600 dark:from-zinc-900/40 dark:to-zinc-900/20 sm:px-10";

export const clientListCardClass =
  "group rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-sm transition hover:border-[#d4af37]/35 hover:shadow-md dark:border-zinc-700/80 dark:bg-zinc-900/50 dark:hover:border-[#d4af37]/30 sm:p-6";

const ACCOUNT_LINKS = [
  { href: "/mes-commandes", label: "Mes commandes", hint: "Suivi et historique" },
  { href: "/liste-souhaits", label: "Liste de souhaits", hint: "Vos favoris enregistrés" },
  { href: "/compte/notifications", label: "Mes notifications", hint: "Actualités boutique" },
] as const;

/** Liens texte vers les sections client (sans icônes). */
export function ClientAccountQuickLinks({ currentPath }: { currentPath?: string }) {
  return (
    <nav
      className="grid gap-3 sm:grid-cols-3"
      aria-label="Accès rapide espace client"
    >
      {ACCOUNT_LINKS.map((item) => {
        const active = currentPath === item.href || currentPath?.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-xl border px-4 py-4 transition ${
              active
                ? "border-[#d4af37]/50 bg-[#fff9e6]/80 shadow-sm dark:bg-[#d4af37]/10"
                : "border-zinc-200/90 bg-white hover:border-[#d4af37]/35 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:bg-zinc-900/70"
            }`}
          >
            <p className="text-sm font-bold text-zinc-900 dark:text-white">{item.label}</p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{item.hint}</p>
          </Link>
        );
      })}
    </nav>
  );
}

type Props = {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
  /** Affiche les liens rapides sous le titre (Mon espace et pages liées). */
  showQuickLinks?: boolean;
  currentPath?: string;
};

export function ClientAccountPageShell({
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-5xl",
  showQuickLinks = false,
  currentPath,
}: Props) {
  return (
    <div className={clientAccountPageOuterClass}>
      <div className={`mx-auto w-full ${maxWidthClass}`}>
        <header className="relative space-y-4 border-b border-zinc-200/90 pb-8 dark:border-zinc-700/70 md:pb-10">
          <div
            className="absolute -top-8 left-0 h-1 w-16 rounded-full bg-gradient-to-r from-[#d4af37] to-[#9a7328] md:-top-10"
            aria-hidden
          />
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-zinc-900 dark:text-white md:text-3xl">
            {title}
          </h1>
          {subtitle != null && subtitle !== "" ? (
            <div className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 md:text-[15px]">
              {subtitle}
            </div>
          ) : null}
          {showQuickLinks ? (
            <div className="pt-2">
              <ClientAccountQuickLinks currentPath={currentPath} />
            </div>
          ) : null}
        </header>

        <div className="mt-8 md:mt-10">{children}</div>
      </div>
    </div>
  );
}
