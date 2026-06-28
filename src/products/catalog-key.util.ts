/** Clé catalogue stable à partir d'un libellé (ex. « Tenues de match » → `tenues_de_match`). */
export function catalogKeyFromLabel(label: string): string {
  const base = label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || 'categorie';
}

export function ensureUniqueCatalogKey(
  base: string,
  used: Set<string>,
): string {
  let key = base.trim();
  if (!key) key = 'categorie';
  if (!used.has(key)) return key;
  let n = 2;
  while (used.has(`${key}_${n}`)) n += 1;
  return `${key}_${n}`;
}
