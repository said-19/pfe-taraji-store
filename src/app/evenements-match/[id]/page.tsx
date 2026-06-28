import Link from "next/link";
import { MatchEventHeroDisplay } from "../../../components/match-event-hero-display";
import { fetchMatchEventLeaderboard } from "../../../lib/match-events-api";
import { MatchEventClientCards } from "./match-event-client-cards";
import { MatchEventLeaderboardSection } from "./match-event-leaderboard-section";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function MatchEventPage({ params }: Props) {
  const { id } = await params;
  const data = await fetchMatchEventLeaderboard(id, 30);

  if (!data?.event) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="text-xl font-semibold text-zinc-900">Événement introuvable</h1>
        <Link href="/" className="mt-4 inline-block text-red-700 underline">
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  const { event, leaders } = data;
  const collectionName = event.collectionName ?? event.collectionSlug;

  return (
    <div className="min-h-screen bg-zinc-50">
      <MatchEventHeroDisplay event={event} />

      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 md:py-10">
        <MatchEventClientCards
          collectionSlug={event.collectionSlug}
          collectionName={collectionName}
          pointsMultiplier={event.pointsMultiplier}
          prizeDescription={event.prizeDescription}
        />

        <MatchEventLeaderboardSection collectionName={collectionName} leaders={leaders} />
      </div>
    </div>
  );
}
