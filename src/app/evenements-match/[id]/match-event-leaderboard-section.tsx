"use client";

import Link from "next/link";
import { MatchEventLeaderboard } from "../../../components/match-event-leaderboard";
import { useAuth } from "../../../contexts/auth-context";
import type { MatchEventLeaderRow } from "../../../lib/match-events-api";

type Props = {
  collectionName: string;
  leaders: MatchEventLeaderRow[];
};

export function MatchEventLeaderboardSection({ collectionName, leaders }: Props) {
  const { user, loading } = useAuth();
  const isLoggedIn = !loading && Boolean(user);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-start gap-3">
        <span className="text-xl" aria-hidden>
          📊
        </span>
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Classement de l&apos;événement</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Le classement se met à jour à chaque achat éligible dans la collection « {collectionName} »
            {isLoggedIn
              ? ". Vos achats comptent pour votre position."
              : ". Connectez-vous pour participer et cumuler des points."}
          </p>
          {!isLoggedIn && !loading ? (
            <Link
              href="/login"
              className="mt-2 inline-block text-sm font-medium text-red-700 underline"
            >
              Connectez-vous
            </Link>
          ) : null}
        </div>
      </div>
      <MatchEventLeaderboard leaders={leaders} variant="light" />
    </section>
  );
}
