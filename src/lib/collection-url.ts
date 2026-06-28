/**
 * Segment d’URL pour `/collection/[slug]`, aligné sur le slug Mongoose (dérivé du nom côté API).
 */
export function collectionPathSegmentFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
