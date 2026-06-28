import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  enrichIaBody,
  resolveIaSessionFromRequest,
  shouldEnrichIaBody,
} from "./server-ia-session";

const IA_SERVICE =
  process.env.AI_SERVICE_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:5001";

/** Proxy vers le microservice Flask (dossier flask/). */
export async function proxyRequestToIa(
  req: NextRequest,
  pathSegments: string[],
): Promise<NextResponse> {
  const path = pathSegments.filter(Boolean).join("/");
  if (!path) {
    return NextResponse.json({ message: "Chemin IA manquant." }, { status: 404 });
  }
  const url = new URL(req.url);
  const target = `${IA_SERVICE}/${path}${url.search}`;

  const init: RequestInit = {
    method: req.method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  };

  const auth = req.headers.get("authorization");
  if (auth) {
    (init.headers as Record<string, string>)["Authorization"] = auth;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    let bodyText = await req.text();
    if (bodyText && shouldEnrichIaBody(path)) {
      try {
        const parsed = JSON.parse(bodyText) as Record<string, unknown>;
        const session = await resolveIaSessionFromRequest(req);
        bodyText = JSON.stringify(enrichIaBody(parsed, session));
      } catch {
        /* corps non-JSON : relayer tel quel */
      }
    }
    if (bodyText) init.body = bodyText;
  }

  try {
    const res = await fetch(target, init);
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Microservice IA indisponible. Démarrez Flask (cd flask && python run.py).",
      },
      { status: 503 },
    );
  }
}
