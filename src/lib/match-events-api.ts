import { apiFetch } from "./api";
import { productImageSrc } from "./products-api";

export type MatchEventPhase = "upcoming" | "live" | "ended";

export type MatchEvent = {
  _id: string;
  name: string;
  opponent: string;
  competition: string;
  preMatchStartsAt: string;
  kickoffAt: string;
  postMatchEndsAt: string;
  pointsMultiplier: number;
  prizeDescription: string;
  collectionSlug: string;
  opponentCrestUrl: string;
  bannerImageUrl: string;
  isActive: boolean;
  phase: MatchEventPhase;
  collectionName?: string;
};

export type MatchEventLeaderRow = {
  rank: number;
  name: string;
  points: number;
  totalSpentTnd: number;
  orderCount: number;
};

export function matchEventImageSrc(url: string): string {
  const u = url.trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const path = u.startsWith("/") ? u : `/${u}`;
  if (path.startsWith("/assets/")) return path;
  return productImageSrc(u.startsWith("/") ? u.slice(1) : u);
}

export async function fetchActiveMatchEvent(): Promise<MatchEvent | null> {
  try {
    return await apiFetch<MatchEvent | null>("/match-events/active", {
      method: "GET",
      token: null,
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

export async function fetchMatchEvent(id: string): Promise<MatchEvent | null> {
  try {
    return await apiFetch<MatchEvent>(`/match-events/${encodeURIComponent(id)}`, {
      method: "GET",
      token: null,
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

export async function fetchMatchEventLeaderboard(
  id: string,
  limit = 20,
): Promise<{ event: MatchEvent; leaders: MatchEventLeaderRow[] } | null> {
  try {
    return await apiFetch<{ event: MatchEvent; leaders: MatchEventLeaderRow[] }>(
      `/match-events/${encodeURIComponent(id)}/leaderboard?limit=${limit}`,
      { method: "GET", token: null, cache: "no-store" },
    );
  } catch {
    return null;
  }
}

/** Compte à rebours lisible avant le coup d'envoi. */
export function formatKickoffCountdown(kickoffAt: string, now = Date.now()): string {
  const target = new Date(kickoffAt).getTime();
  const diff = Math.max(0, target - now);
  const totalHours = Math.floor(diff / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}j ${hours}h`;
  if (hours > 0) return `${hours}h`;
  const mins = Math.floor(diff / 60_000);
  return `${mins} min`;
}

export function matchEventPhaseLabel(phase: MatchEventPhase): string {
  if (phase === "upcoming") return "À venir";
  if (phase === "live") return "En cours";
  return "Terminé";
}
