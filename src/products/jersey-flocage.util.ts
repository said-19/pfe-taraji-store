export const FLOCAGE_SUPPLEMENT_TND = 10;

function isKidsAwayJerseyTitle(title: string): boolean {
  const t = title.toUpperCase();
  return (
    t.includes('EXTERIEUR') || t.includes('EXTÉRIEUR') || t.includes('AWAY')
  );
}

/** Titre normalisé pour comparaisons flocage or / classique (accents, tirets). */
export function normalizeFlocageTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

type TitleMatcher = (t: string) => boolean;

/** Flocage non doré (maillots domicile / 3e / 4e / CL Kombat rouge-jaune, etc.). Évalué en premier. */
const FLOCAGE_NON_GOLD_TITLE_MATCHERS: TitleMatcher[] = [
  (t) =>
    t.includes('kombat') &&
    (t.includes('rouge et jaune') ||
      (t.includes('rouge') && t.includes('jaune'))),
  (t) => t.includes('kombat pro'),
  (t) =>
    t.includes('home kit') && t.includes('joueur') && t.includes('officiel'),
  (t) =>
    t.includes('special edition') &&
    (t.includes('4th') ||
      t.includes('long sleeve') ||
      t.includes('long sleeves')),
  (t) =>
    (t.includes('maillot 4e') ||
      t.includes('4e esperance') ||
      t.includes('4e ') ||
      t.includes('4eme')) &&
    t.includes('players edition') &&
    t.includes('black'),
  (t) => t.includes('3rd kit') && t.includes('vert') && t.includes('blanc'),
  (t) => t.includes('third edition') && t.includes('vert'),
];

/** Flocage doré explicite (liste produits validée). */
const FLOCAGE_GOLD_TITLE_MATCHERS: TitleMatcher[] = [
  (t) =>
    t.includes('exterieur') &&
    t.includes('enfant') &&
    (t.includes('25-2026') || t.includes('25-26')),
  (t) => t.includes('away') && t.includes('stadium') && t.includes('bleu'),
  (t) =>
    t.includes('away') &&
    t.includes('officiel') &&
    t.includes('joueur') &&
    t.includes('bleu'),
  (t) => t.includes('champions league') && t.includes('black edition'),
];

function titleMatchesAny(matchers: TitleMatcher[], t: string): boolean {
  return matchers.some((m) => m(t));
}

export function isJerseyFlocageEligible(p: {
  mainCategory: string;
  subCategory: string;
  title: string;
}): boolean {
  if (p.mainCategory === 'tenues_de_match') {
    return [
      'tenues_domiciles',
      'tenues_exterieures',
      'tenues_troisieme',
      'tenues_quatrieme',
    ].includes(p.subCategory);
  }
  if (p.mainCategory === 'enfants_bebes' && p.subCategory === 'tenues_match') {
    return isKidsAwayJerseyTitle(p.title);
  }
  return false;
}

/**
 * Flocage doré à l’aperçu : titres explicites + autres maillots « extérieur » en rayon.
 * Les maillots domicile / 3e / 4e / CL Kombat rouge-jaune, etc. sont exclus (liste NON_GOLD).
 */
export function isJerseyFlocageGold(p: {
  mainCategory: string;
  subCategory: string;
  title: string;
}): boolean {
  const t = normalizeFlocageTitleForMatch(p.title);
  if (titleMatchesAny(FLOCAGE_NON_GOLD_TITLE_MATCHERS, t)) return false;
  if (titleMatchesAny(FLOCAGE_GOLD_TITLE_MATCHERS, t)) return true;
  if (p.subCategory === 'tenues_exterieures') return true;
  return false;
}

export type ParsedCatalogPlayer = { number: string; name: string };

export function parseCatalogPlayerLine(
  line: string,
): ParsedCatalogPlayer | null {
  const m = line.trim().match(/^(\d{1,2})\s+(.+)$/);
  if (!m) return null;
  const name = m[2]
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  return {
    number: String(parseInt(m[1], 10)),
    name,
  };
}

export function hasValidCatalogPlayers(
  players: string[] | undefined | null,
): boolean {
  if (!players?.length) return false;
  return players.some((line) => parseCatalogPlayerLine(line) != null);
}

/** Flocage activé boutique : image flocage admin + joueurs valides (config fiche produit). */
export function isFlocageOfferedToClient(p: {
  players?: string[] | null;
  flocageImageUrl?: string | null;
}): boolean {
  if (!String(p.flocageImageUrl ?? '').trim()) return false;
  return hasValidCatalogPlayers(p.players);
}
