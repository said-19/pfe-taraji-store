const MAIN: Record<string, string> = {
  tenues_de_match: "Tenues de match",
  mode: "Mode",
  team_wear: "Team wear",
  teamwear: "Team wear",
  enfants_bebes: "Enfants & bébés",
};

const SUB: Record<string, string> = {
  maillots_domicile: "Maillots domicile",
  maillots_exterieur: "Maillots extérieur",
  maillots_third: "Third kits",
  maillots_portes: "Maillots portés",
  training: "Training",
  lifestyle: "Lifestyle",
  tshirts_polos: "T-shirts & polos",
  sweats_hoodies: "Sweats & hoodies",
  vestes: "Vestes",
  pantalons_shorts: "Pantalons & shorts",
  chaussures: "Chaussures",
  sacs: "Sacs & bagages",
  bonnets_echarpes: "Bonnets & écharpes",
  autres_accessoires: "Autres accessoires",
  bebe: "Bébé",
  enfant: "Enfant",
  tenues_domiciles: "Tenues domicile",
  tenues_exterieures: "Tenues extérieur",
  tenues_troisieme: "Maillot troisième",
  tenues_quatrieme: "Maillot quatrième",
  tenues_match: "Tenues de match",
  tenues_handball: "Tenues handball",
  tenues_de_gardien: "Tenues de gardien",
  prematch: "Pré-match",
  survetements: "Survêtements",
  sweatshirts: "Sweat-shirts",
  jogging: "Jogging",
  chemises: "Chemises",
  debardeurs: "Débardeurs",
  vestes_doudounes: "Vestes & doudounes",
};

export function mainCategoryLabelFr(key: string | undefined): string {
  if (!key) return "";
  return MAIN[key] ?? key.replace(/_/g, " ");
}

export function subCategoryLabelFr(key: string | undefined): string {
  if (!key) return "";
  return SUB[key] ?? key.replace(/_/g, " ");
}

export function catalogueHrefMain(mainCategory: string) {
  return `/catalogue?main=${encodeURIComponent(mainCategory)}`;
}

export function catalogueHrefSub(mainCategory: string, subCategory: string) {
  return `/catalogue?main=${encodeURIComponent(mainCategory)}&sub=${encodeURIComponent(subCategory)}`;
}

/** Marque officielle « Taraji Store » (exclusivité boutique). */
export function isTarajiStoreExclusive(brand: string | undefined): boolean {
  const n = (brand ?? "").trim().toUpperCase().replace(/\s+/g, " ");
  return n === "TARAJI STORE";
}
