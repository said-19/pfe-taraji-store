import type { BoutiqueLocation } from "./site-api";

/** URL utilisable en `src` d’iframe (embed Google Maps uniquement). */
export function boutiqueEmbedSrc(b: BoutiqueLocation): string | undefined {
  const u = b.mapEmbedUrl?.trim() ?? "";
  if (!u) return undefined;
  if (u.includes("/maps/embed") || u.includes("output=embed")) return u;
  return undefined;
}

/**
 * Lien « Obtenir l’itinéraire » : champ dédié, sinon lien Partager collé par erreur dans l’embed,
 * sinon itinéraire vers l’adresse texte.
 */
export function boutiqueDirectionsUrl(b: BoutiqueLocation): string | undefined {
  const d = b.directionsUrl?.trim();
  if (d) return d;
  const m = b.mapEmbedUrl?.trim() ?? "";
  if (
    m &&
    !m.includes("/maps/embed") &&
    /google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(m)
  ) {
    return m;
  }
  const addr = b.address?.trim();
  if (addr) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
  }
  return undefined;
}
