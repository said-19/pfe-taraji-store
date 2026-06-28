"use client";

import { MatchEventHeroDisplay } from "./match-event-hero-display";
import type { MatchEvent } from "../lib/match-events-api";

type Props = { event: MatchEvent };

export function HomeMatchEventBanner({ event }: Props) {
  return (
    <MatchEventHeroDisplay
      event={event}
      ctaHref={`/evenements-match/${event._id}`}
      ctaLabel="Voir l'événement →"
    />
  );
}
