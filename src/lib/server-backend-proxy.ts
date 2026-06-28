import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const BACKEND =
  process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";

/**
 * Transfère la requête vers Nest (même chemin relatif qu’après /api).
 * Utilisé par le catch-all et par des routes dédiées (wishlist, newsletter, etc.).
 */
export async function proxyRequestToBackend(
  req: NextRequest,
  pathSegments: string[],
): Promise<NextResponse> {
  const path = pathSegments.filter(Boolean).join("/");
  if (!path) {
    return NextResponse.json({ message: "Chemin API manquant." }, { status: 404 });
  }
  const url = new URL(req.url);
  const target = `${BACKEND}/${path}${url.search}`;
  const fwd = new Headers(req.headers);
  const auth = req.headers.get("authorization");
  if (auth) {
    fwd.set("Authorization", auth);
  }
  for (const h of ["host", "connection", "content-length"]) {
    fwd.delete(h);
  }
  const contentType = req.headers.get("content-type") ?? "";
  const isMultipart = contentType.includes("multipart/form-data");

  const init: RequestInit = {
    method: req.method,
    headers: fwd,
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    // Relayer le corps brut : si on repasse par `FormData` puis `fetch`, le boundary
    // du Content-Type d’origine ne correspond plus au corps → Multer « Unexpected end of form ».
    const buf = await req.arrayBuffer();
    if (buf.byteLength) init.body = buf;
    if (isMultipart) {
      fwd.set("content-type", contentType);
    }
  }
  try {
    // OAuth /auth/google renvoie une 302 vers accounts.google.com : sans redirect:
    // "manual", fetch suit la chaîne côté serveur et le client reçoit une réponse
    // incohérente au lieu d’être redirigé vers Google.
    const res = await fetch(target, { ...init, redirect: "manual" });
    const location = res.headers.get("Location");
    if (location && res.status >= 300 && res.status < 400) {
      const absolute = /^https?:\/\//i.test(location)
        ? location
        : new URL(location, `${BACKEND}/`).toString();
      const ok = [301, 302, 303, 307, 308].includes(res.status);
      return NextResponse.redirect(absolute, ok ? res.status : 302);
    }
    const out = new NextResponse(res.body, {
      status: res.status,
      statusText: res.statusText,
    });
    res.headers.forEach((v, k) => {
      if (k.toLowerCase() === "transfer-encoding") return;
      out.headers.set(k, v);
    });
    return out;
  } catch {
    return NextResponse.json(
      {
        message: `Backend injoignable (${BACKEND}). Lancez Nest sur ce port.`,
      },
      { status: 502 },
    );
  }
}
