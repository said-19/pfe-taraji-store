/**
 * Anciens IDs générés avec un horodatage (`order:<mongoId>:<ts>`) — on ramène à l’ID stable.
 */
export function normalizeClientNotificationId(raw: string): string {
  let decoded = String(raw ?? "").trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* URL mal formée : on garde la valeur brute */
  }
  decoded = decoded.trim();
  const legacy = /^order:([a-f0-9]{24}):(\d+)$/i.exec(decoded);
  if (legacy) return `order:${legacy[1]}`;
  return decoded;
}
