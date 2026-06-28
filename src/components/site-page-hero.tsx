import Link from "next/link";
import { Fragment, type ReactNode } from "react";

export type SitePageHeroCrumb = { label: string; href?: string };

type Props = {
  title: string;
  breadcrumbs: SitePageHeroCrumb[];
  subtitle?: ReactNode;
  titleClassName?: string;
  /** Hero clair type vitrine (titres foncés sur fond blanc). */
  tone?: "dark" | "light";
};

export function SitePageHero({
  title,
  breadcrumbs,
  subtitle,
  titleClassName,
  tone = "dark",
}: Props) {
  const defaultTitleClass =
    "font-taraji-display mt-7 max-w-4xl break-words text-[clamp(2.1rem,9.2vw,3.2rem)] uppercase leading-[0.95] tracking-wide text-white md:text-5xl md:leading-[0.95] lg:text-6xl";
  const lightTitleClass =
    "mt-6 max-w-4xl break-words text-[clamp(1.75rem,5.5vw,2.75rem)] font-bold uppercase leading-tight tracking-[0.08em] text-zinc-900 md:mt-8 md:text-4xl";

  if (tone === "light") {
    return (
      <div className="border-b border-zinc-200 bg-white text-zinc-900">
        <div className="relative mx-auto max-w-7xl px-4 py-8 md:py-10">
          <nav
            className="flex flex-wrap items-center gap-y-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500"
            aria-label="Fil d'Ariane"
          >
            {breadcrumbs.map((c, i) => (
              <Fragment key={`${c.label}-${i}`}>
                {i > 0 ? (
                  <span className="mx-2 text-zinc-300" aria-hidden>
                    /
                  </span>
                ) : null}
                {i === breadcrumbs.length - 1 ? (
                  <span className="text-zinc-800">{c.label}</span>
                ) : c.href ? (
                  <Link href={c.href} className="text-zinc-500 transition hover:text-[#b91c1c]">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-zinc-500">{c.label}</span>
                )}
              </Fragment>
            ))}
          </nav>
          <h1 className={titleClassName ?? lightTitleClass}>{title}</h1>
          {subtitle != null && subtitle !== "" ? (
            <p className="mt-3 text-sm font-medium text-zinc-500 md:text-base">{subtitle}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-[#0c0c0e] via-[#121218] to-[#1a1510] text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 90% 80% at 0% 0%, rgba(185,28,28,0.45), transparent 55%), radial-gradient(ellipse 70% 60% at 100% 100%, rgba(212,175,55,0.18), transparent 50%)",
        }}
        aria-hidden
      />
      <div className="relative mx-auto max-w-7xl px-4 py-10 md:py-14">
        <nav
          className="flex flex-wrap items-center gap-y-1 text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500"
          aria-label="Fil d'Ariane"
        >
          {breadcrumbs.map((c, i) => (
            <Fragment key={`${c.label}-${i}`}>
              {i > 0 ? (
                <span className="mx-2 text-zinc-600" aria-hidden>
                  /
                </span>
              ) : null}
              {i === breadcrumbs.length - 1 ? (
                <span className="text-[#e8d48b]">{c.label}</span>
              ) : c.href ? (
                <Link href={c.href} className="text-zinc-400 transition hover:text-[#d4af37]">
                  {c.label}
                </Link>
              ) : (
                <span className="text-zinc-400">{c.label}</span>
              )}
            </Fragment>
          ))}
        </nav>
        <h1 className={titleClassName ?? defaultTitleClass}>{title}</h1>
        {subtitle != null && subtitle !== "" ? (
          <p className="font-taraji-display mt-4 text-[clamp(0.8rem,2.8vw,1rem)] text-[#d4af37] md:text-base">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
