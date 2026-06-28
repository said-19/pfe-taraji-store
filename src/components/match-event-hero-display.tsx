import { TarajiCtaLink } from "./taraji-cta-button";
import {
  formatKickoffCountdown,
  matchEventImageSrc,
  matchEventPhaseLabel,
  type MatchEvent,
} from "../lib/match-events-api";

type Props = {
  event: MatchEvent;
  /** Lien du bouton principal (optionnel). */
  ctaHref?: string;
  ctaLabel?: string;
};

function matchEventHeadline(event: MatchEvent): { primary: string; secondary: string } {
  const matchup = `Espérance VS ${event.opponent}`;
  const name = event.name.trim();
  const competition = event.competition.trim();
  const nameMatchesCompetition =
    name.length > 0 && competition.length > 0 && name.toLowerCase() === competition.toLowerCase();

  if (nameMatchesCompetition || !name) {
    return { primary: matchup, secondary: competition || "Événement match" };
  }
  return { primary: name, secondary: matchup };
}

function formatKickoffDate(kickoffAt: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(kickoffAt));
  } catch {
    return "";
  }
}

function IconClock({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconStar({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2l2.9 6.9 7.5.6-5.7 4.9 1.7 7.3L12 18.8 7.6 22.7l1.7-7.3L3.6 9.5l7.5-.6L12 2z" />
    </svg>
  );
}

function MatchEventMeta({
  event,
  countdown,
  ctaHref,
  ctaLabel,
  overlay = false,
}: {
  event: MatchEvent;
  countdown: string;
  ctaHref?: string;
  ctaLabel: string;
  overlay?: boolean;
}) {
  const { primary, secondary } = matchEventHeadline(event);
  const kickoffLabel = formatKickoffDate(event.kickoffAt);
  const phaseLabel = matchEventPhaseLabel(event.phase);

  return (
    <div className={`relative ${overlay ? "" : "mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10"}`}>
      <div className="flex flex-wrap items-center gap-2">
        {event.competition ? (
          <span className="rounded-full border border-white/20 bg-white/[0.08] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
            {event.competition}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1 rounded-full bg-[#d4af37] px-3 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-black shadow-[0_0_20px_rgba(212,175,55,0.35)]">
          <IconStar />
          {event.pointsMultiplier}x points
        </span>
        {event.phase !== "upcoming" ? (
          <span
            className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${
              event.phase === "live"
                ? "border border-red-400/50 bg-red-600/90 text-white"
                : "border border-white/15 bg-white/10 text-zinc-300"
            }`}
          >
            {phaseLabel}
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="min-w-0 max-w-2xl space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#d4af37]/90">
            Événement match
          </p>
          <h2 className="font-taraji-display text-2xl font-bold uppercase leading-tight tracking-wide text-white sm:text-3xl md:text-[2rem]">
            {primary}
          </h2>
          <p className="text-sm font-medium text-zinc-300 md:text-base">{secondary}</p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:w-auto lg:justify-end">
          <div className="rounded-xl border border-[#d4af37]/25 bg-black/45 px-4 py-3 backdrop-blur-md">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">
              <IconClock className="text-[#d4af37]" />
              Coup d&apos;envoi
            </div>
            <p className="mt-1 font-taraji-display text-2xl font-bold tabular-nums tracking-wide text-[#d4af37]">
              {countdown}
            </p>
            {kickoffLabel ? (
              <p className="mt-0.5 text-xs capitalize text-zinc-500">{kickoffLabel}</p>
            ) : null}
          </div>

          {ctaHref ? (
            <TarajiCtaLink href={ctaHref} size="md" className="sm:min-w-[220px]">
              {ctaLabel.replace(/\s*→\s*$/, "")}
              <span className="inline-block transition-transform group-hover:translate-x-0.5" aria-hidden>
                →
              </span>
            </TarajiCtaLink>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function MatchEventHeroDisplay({
  event,
  ctaHref,
  ctaLabel = "Voir l'événement →",
}: Props) {
  const bannerSrc = matchEventImageSrc(event.bannerImageUrl);
  const countdown = formatKickoffCountdown(event.kickoffAt);

  if (bannerSrc) {
    return (
      <section
        className="relative min-h-[100svh] w-full overflow-hidden bg-zinc-950"
        aria-label="Événement match"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={bannerSrc}
          alt={`${event.name} — Espérance VS ${event.opponent}`}
          className="absolute inset-0 h-full w-full object-cover object-center"
          decoding="async"
        />

        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-[#d4af37]/60 to-transparent"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[min(50%,380px)] bg-gradient-to-t from-zinc-950 via-zinc-950/88 to-transparent"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/35 to-transparent"
          aria-hidden
        />

        <div className="relative z-10 flex min-h-[100svh] w-full flex-col justify-end px-4 pb-8 pt-24 md:px-6 md:pb-10">
          <div className="mx-auto w-full max-w-7xl">
            <MatchEventMeta
              event={event}
              countdown={countdown}
              ctaHref={ctaHref}
              ctaLabel={ctaLabel}
              overlay
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="relative overflow-hidden border-b border-[#d4af37]/25 bg-zinc-950"
      aria-label="Événement match"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 55% 45% at 15% 30%, rgba(185,28,28,0.35), transparent), radial-gradient(ellipse 50% 40% at 90% 70%, rgba(212,175,55,0.18), transparent)",
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/50 to-transparent"
        aria-hidden
      />
      <MatchEventMeta event={event} countdown={countdown} ctaHref={ctaHref} ctaLabel={ctaLabel} />
    </section>
  );
}
