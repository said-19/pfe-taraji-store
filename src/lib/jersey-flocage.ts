/** Même règles métier que le backend (`jersey-flocage.util.ts`). */

export const FLOCAGE_SUPPLEMENT_TND = 10;

/**
 * PNG par chiffre (`backend/assets/flocage-numbers/0.png` … `9.png`), servis par Nest sous `/assets/…`
 * (Next rewrite ` /assets/:path*` → backend).
 */
export const FLOCAGE_NUMBER_IMAGE_BASE = "/assets/flocage-numbers";

/** Aperçu flocage or — nom et chiffres alignés (maillots `isJerseyFlocageGold`). */
export const FLOCAGE_PREVIEW_GOLD_HEX = "#e8c040";

/**
 * Aperçu flocage standard — même teinte pour le nom et les PNG (noir profond type maillot).
 */
export const FLOCAGE_PREVIEW_STANDARD_HEX = "#171717";

/**
 * Filtre sur les PNG de chiffres pour rapprocher l’or du texte (`FLOCAGE_PREVIEW_GOLD_HEX`).
 */
export const FLOCAGE_NUMBER_IMG_FILTER_GOLD =
  "drop-shadow(0 2px 2px rgba(0,0,0,0.5)) drop-shadow(0 3px 14px rgba(232,192,64,0.32)) brightness(0) saturate(100%) invert(79%) sepia(48%) saturate(680%) hue-rotate(356deg) brightness(1.07) contrast(1.02)";

/**
 * Filtre sur les PNG pour matcher `FLOCAGE_PREVIEW_STANDARD_HEX` (noir → gris très foncé comme le nom).
 */
export const FLOCAGE_NUMBER_IMG_FILTER_STANDARD =
  "drop-shadow(0 2px 1px rgba(255,255,255,0.4)) drop-shadow(0 3px 10px rgba(0,0,0,0.5)) brightness(0) saturate(100%) invert(10%)";

/** Jusqu’à 2 chiffres (1–99) : une image par chiffre, côte à côte. */
export function flocageNumberDigitChars(rawNumber: string): string[] {
  const d = rawNumber.replace(/\D/g, "").slice(0, 2);
  if (!d) return [];
  return d.split("");
}

function isKidsAwayJerseyTitle(title: string): boolean {
  const t = title.toUpperCase();
  return (
    t.includes("EXTERIEUR") ||
    t.includes("EXTÉRIEUR") ||
    t.includes("AWAY")
  );
}

/** Aligné sur `normalizeFlocageTitleForMatch` côté backend. */
function normalizeFlocageTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

type TitleMatcher = (t: string) => boolean;

/** Flocage non doré — évalué en premier. */
const FLOCAGE_NON_GOLD_TITLE_MATCHERS: TitleMatcher[] = [
  (t) =>
    t.includes("kombat") &&
    (t.includes("rouge et jaune") ||
      (t.includes("rouge") && t.includes("jaune"))),
  (t) => t.includes("kombat pro"),
  (t) =>
    t.includes("home kit") &&
    t.includes("joueur") &&
    t.includes("officiel"),
  (t) =>
    t.includes("special edition") &&
    (t.includes("4th") ||
      t.includes("long sleeve") ||
      t.includes("long sleeves")),
  (t) =>
    (t.includes("maillot 4e") ||
      t.includes("4e esperance") ||
      t.includes("4e ") ||
      t.includes("4eme")) &&
    t.includes("players edition") &&
    t.includes("black"),
  (t) =>
    t.includes("3rd kit") && t.includes("vert") && t.includes("blanc"),
  (t) => t.includes("third edition") && t.includes("vert"),
];

const FLOCAGE_GOLD_TITLE_MATCHERS: TitleMatcher[] = [
  /** MAILLOT EXTERIEUR ENFANT 25-2026 (ou 25-26) */
  (t) =>
    t.includes("exterieur") &&
    t.includes("enfant") &&
    (t.includes("25-2026") || t.includes("25-26")),
  (t) => t.includes("away") && t.includes("stadium") && t.includes("bleu"),
  (t) =>
    t.includes("away") &&
    t.includes("officiel") &&
    t.includes("joueur") &&
    t.includes("bleu"),
  (t) => t.includes("champions league") && t.includes("black edition"),
];

function titleMatchesAny(matchers: TitleMatcher[], t: string): boolean {
  return matchers.some((m) => m(t));
}

export function isJerseyFlocageEligible(product: {
  mainCategory: string;
  subCategory: string;
  title: string;
}): boolean {
  if (product.mainCategory === "tenues_de_match") {
    return [
      "tenues_domiciles",
      "tenues_exterieures",
      "tenues_troisieme",
      "tenues_quatrieme",
    ].includes(product.subCategory);
  }
  if (
    product.mainCategory === "enfants_bebes" &&
    product.subCategory === "tenues_match"
  ) {
    return isKidsAwayJerseyTitle(product.title);
  }
  return false;
}

export function isJerseyFlocageGold(product: {
  mainCategory: string;
  subCategory: string;
  title: string;
}): boolean {
  const t = normalizeFlocageTitleForMatch(product.title);
  if (titleMatchesAny(FLOCAGE_NON_GOLD_TITLE_MATCHERS, t)) return false;
  if (titleMatchesAny(FLOCAGE_GOLD_TITLE_MATCHERS, t)) return true;
  if (product.subCategory === "tenues_exterieures") return true;
  return false;
}

export type CatalogPlayerOption = {
  key: string;
  number: string;
  name: string;
  label: string;
};

export function catalogPlayerOptions(
  players: string[] | undefined | null,
): CatalogPlayerOption[] {
  if (!players?.length) return [];
  const out: CatalogPlayerOption[] = [];
  for (const line of players) {
    const m = line.trim().match(/^(\d{1,2})\s+(.+)$/);
    if (!m) continue;
    const num = String(parseInt(m[1], 10));
    const name = m[2]
      .trim()
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ");
    out.push({
      key: `${num}|${name}`,
      number: num,
      name,
      label: `${num} — ${name}`,
    });
  }
  return out;
}

/** Au moins une ligne joueur valide (`"10 Nom Prénom"`). */
export function hasValidCatalogPlayers(
  players: string[] | undefined | null,
): boolean {
  return catalogPlayerOptions(players).length > 0;
}

/**
 * Flocage proposé au client lorsque l’admin a configuré le produit :
 * image flocage (galerie) + au moins un joueur valide (`"10 Nom Prénom"`).
 */
export function isFlocageOfferedToClient(product: {
  players?: string[] | null;
  flocageImageUrl?: string | null;
}): boolean {
  if (!product.flocageImageUrl?.trim()) return false;
  return hasValidCatalogPlayers(product.players);
}

export function isAssetPath3D(assetPath: string): boolean {
  const base = assetPath
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.toLowerCase() ?? "";
  return base.startsWith("3d");
}

export function resolve3dImageIndex(
  product: {
    imageUrl: string;
    imageGalleryUrls?: string[];
  },
  resolveSrc: (path: string) => string,
  allImageUrls: string[],
): number {
  const paths: string[] = [];
  if (product.imageUrl) paths.push(product.imageUrl);
  for (const u of product.imageGalleryUrls ?? []) paths.push(u);
  for (const p of paths) {
    if (!isAssetPath3D(p)) continue;
    const url = resolveSrc(p);
    const i = allImageUrls.indexOf(url);
    if (i >= 0) return i;
  }
  return -1;
}
