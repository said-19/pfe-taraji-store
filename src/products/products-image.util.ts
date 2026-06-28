/** Chemin servi sous `/assets/...` (ex. entrée JSON `assets/product-images/x.png`). */
export function imageStoredToUrlPath(stored?: string): string {
  if (!stored?.trim()) return '';
  const t = stored.trim().replace(/\\/g, '/');
  return t.startsWith('/') ? t : `/${t}`;
}
