import type { NextRequest } from "next/server";

export type IaSessionContext = {
  userId?: string;
  email?: string;
};

const BACKEND =
  process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";

/** Résout le profil client via Nest `/auth/me` (Bearer du navigateur). */
export async function resolveIaSessionFromRequest(
  req: NextRequest,
): Promise<IaSessionContext> {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return {};

  try {
    const res = await fetch(`${BACKEND}/auth/me`, {
      method: "GET",
      headers: { Authorization: auth, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return {};
    const user = (await res.json()) as { id?: string; email?: string };
    if (!user.id && !user.email) return {};
    return {
      userId: user.id,
      email: user.email?.toLowerCase(),
    };
  } catch {
    return {};
  }
}

const ENRICH_PATHS = new Set(["chat", "recommend", "order/track"]);

export function shouldEnrichIaBody(path: string): boolean {
  return ENRICH_PATHS.has(path.replace(/^\/+/, ""));
}

/** Fusionne userId / email session dans le corps Flask (sans écraser les champs explicites). */
export function enrichIaBody(
  body: Record<string, unknown>,
  session: IaSessionContext,
): Record<string, unknown> {
  const out = { ...body };
  if (session.userId && !out.userId && !out.user_id) {
    out.userId = session.userId;
    out.user_id = session.userId;
  }
  if (session.email && !out.email) {
    out.email = session.email;
  }
  return out;
}
