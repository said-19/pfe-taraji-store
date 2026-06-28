/** Libellés FR pour filtres / menu (clés catalogue). */

const MAIN: Record<string, string> = {
  tenues_de_match: 'Tenues de match',
  team_wear: 'Team wear',
  mode: 'Mode',
  enfants_bebes: 'Enfants & bébés',
  accessoires: 'Accessoires',
};

const SUB: Record<string, string> = {
  maillots_domicile: 'Maillots domicile',
  maillots_exterieur: 'Maillots extérieur',
  maillots_third: 'Third kits',
  maillots_portes: 'Maillots portés',
  training: 'Training',
  lifestyle: 'Lifestyle',
  tshirts_polos: 'T-shirts & polos',
  sweats_hoodies: 'Sweats & hoodies',
  vestes: 'Vestes',
  pantalons_shorts: 'Pantalons & shorts',
  chaussures: 'Chaussures',
  sacs: 'Sacs & bagages',
  bonnets_echarpes: 'Bonnets & écharpes',
  autres_accessoires: 'Autres accessoires',
  bebe: 'Bébé',
  enfant: 'Enfant',
  tenues_domiciles: 'Maillots domicile',
  tenues_exterieures: 'Maillots extérieur',
  tenues_troisieme: 'Maillot troisième',
  tenues_quatrieme: 'Maillot quatrième',
  tenues_match: 'Tenues de match',
  tenues_handball: 'Tenues handball',
  tenues_de_gardien: 'Tenues de gardien',
  prematch: 'Pré-match',
  survetements: 'Survêtements',
  sweatshirts: 'Sweat-shirts',
  jogging: 'Jogging',
  chemises: 'Chemises',
  debardeurs: 'Débardeurs',
  vestes_doudounes: 'Vestes & doudounes',
};

export function mainCategoryLabel(key: string): string {
  return MAIN[key] ?? key.replace(/_/g, ' ');
}

export function subCategoryLabel(key: string): string {
  return SUB[key] ?? key.replace(/_/g, ' ');
}
