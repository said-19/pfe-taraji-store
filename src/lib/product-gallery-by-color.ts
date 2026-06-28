/**
 * Associe la couleur choisie à une image de galerie dont le nom de fichier commence par un préfixe couleur
 * (ex. "BLACK SANS MANCHES GILET PRIMS 2026 2.png").
 * Ne modifie pas les données produit : uniquement des chemins / URLs déjà résolus.
 */

/** Extrait le nom de fichier (sans query) depuis une URL absolue ou relative. */
export function galleryImageBasename(url: string): string {
  const raw = url.split("?")[0] ?? "";
  const last = raw.split("/").pop() ?? "";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/** Normalise pour comparaison avec le début du nom de fichier. */
function normalizePrefixToken(s: string): string {
  return s
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(/[^A-Z0-9\s]/g, "");
}

/**
 * Synonymes FR / EN / libellés UI → préfixes probables en tête de nom de fichier.
 * Ordre : synonymes les plus discriminants en premier (gérés ensuite par tri par longueur).
 */
const COLOR_SYNONYMS: Record<string, string[]> = {
  NOIR: ["BLACK", "NOIR"],
  BLACK: ["BLACK", "NOIR"],
  BLANC: ["WHITE", "BLANC"],
  WHITE: ["WHITE", "BLANC"],
  ROUGE: ["RED", "ROUGE"],
  RED: ["RED", "ROUGE"],
  JAUNE: ["YELLOW", "JAUNE", "GOLD", "OR"],
  YELLOW: ["YELLOW", "JAUNE"],
  OR: ["GOLD", "OR", "YELLOW"],
  GOLD: ["GOLD", "OR"],
  BLEU: ["BLUE", "BLEU", "NAVY"],
  BLUE: ["BLUE", "BLEU"],
  NAVY: ["NAVY", "BLEU", "BLUE"],
  VERT: ["GREEN", "VERT"],
  GREEN: ["GREEN", "VERT"],
  GRIS: ["GREY", "GRAY", "GRIS", "SILVER", "ARGENT"],
  GREY: ["GREY", "GRAY", "GRIS"],
  GRAY: ["GRAY", "GREY", "GRIS"],
  ROSE: ["PINK", "ROSE"],
  PINK: ["PINK", "ROSE"],
  ORANGE: ["ORANGE"],
  VIOLET: ["PURPLE", "VIOLET"],
  PURPLE: ["PURPLE", "VIOLET"],
  BEIGE: ["BEIGE"],
  MARRON: ["BROWN", "MARRON"],
  BROWN: ["BROWN", "MARRON"],
  BORDEAUX: ["BURGUNDY", "BORDEAUX", "MAROON"],
  BURGUNDY: ["BURGUNDY", "BORDEAUX"],
  ARGENT: ["SILVER", "ARGENT", "GREY", "GRAY"],
  SILVER: ["SILVER", "ARGENT"],
  MULTICOLORE: ["MULTI", "MULTICOLOR", "MULTICOLOUR"],
  MULTICOLOR: ["MULTI", "MULTICOLOR"],
};

/** Construit la liste des préfixes à tester pour une valeur `colors[]` du produit. */
export function colorSelectionToFilenamePrefixes(selectedColor: string): string[] {
  const raw = selectedColor.trim();
  if (!raw) return [];

  const key = normalizePrefixToken(raw).replace(/ /g, "_");
  const spaced = normalizePrefixToken(raw);
  const compact = spaced.replace(/\s+/g, "");

  const out = new Set<string>();

  const push = (p: string) => {
    const n = normalizePrefixToken(p);
    if (n.length) out.add(n.replace(/ /g, "_"));
  };

  push(spaced);
  push(compact);

  const mapKey = spaced.replace(/ /g, "_");
  const syn = COLOR_SYNONYMS[mapKey] ?? COLOR_SYNONYMS[compact];
  if (syn) for (const s of syn) push(s);

  // Tri : préfixes les plus longs en premier (ex. "NAVY" avant "BLEU" si les deux matchent — rare)
  return [...out].sort((a, b) => b.length - a.length);
}

function basenameStartsWithColorPrefix(basename: string, prefix: string): boolean {
  const base = basename.toUpperCase();
  const p = prefix.toUpperCase();
  if (!p) return false;
  const stem = base.replace(/\.[A-Z0-9]+$/i, "");
  if (stem.startsWith(`${p} `) || stem.startsWith(`${p}_`) || stem.startsWith(`${p}.`)) return true;
  if (stem === p) return true;
  return false;
}

/**
 * Retourne l’index dans `resolvedGalleryUrls` de la première image dont le fichier commence par un préfixe
 * dérivé de `selectedColor`, ou `null` si aucune correspondance.
 */
export function findGalleryImageIndexByColorPrefix(
  resolvedGalleryUrls: string[],
  selectedColor: string | null,
): number | null {
  if (!selectedColor?.trim() || resolvedGalleryUrls.length === 0) return null;

  const prefixes = colorSelectionToFilenamePrefixes(selectedColor);
  if (!prefixes.length) return null;

  for (let i = 0; i < resolvedGalleryUrls.length; i++) {
    const name = galleryImageBasename(resolvedGalleryUrls[i]);
    for (const prefix of prefixes) {
      if (basenameStartsWithColorPrefix(name, prefix)) return i;
    }
  }
  return null;
}

function matchImagesByColorKey(
  imagesByColor: Record<string, string[]> | undefined,
  color: string,
): string[] | undefined {
  if (!imagesByColor) return undefined;
  const norm = color.trim().toLowerCase();
  const k = Object.keys(imagesByColor).find((key) => key.trim().toLowerCase() === norm);
  return k ? imagesByColor[k] : undefined;
}

/**
 * Index de l’image principale à afficher pour une couleur (option `imagesByColor` en priorité, sinon préfixe fichier).
 * Fallback : 0.
 */
export function resolveGalleryActiveIndex(
  allResolvedImages: string[],
  selectedColor: string | null,
  imagesByColor: Record<string, string[]> | undefined,
  resolveRaw: (path: string) => string,
): number {
  if (!allResolvedImages.length) return 0;
  const c = selectedColor?.trim() ?? "";
  if (!c) return 0;

  const fromMap = matchImagesByColorKey(imagesByColor, c)?.[0]?.trim();
  if (fromMap) {
    const want = resolveRaw(fromMap);
    const i = allResolvedImages.indexOf(want);
    if (i >= 0) return i;
  }

  const fromPrefix = findGalleryImageIndexByColorPrefix(allResolvedImages, c);
  return fromPrefix ?? 0;
}
