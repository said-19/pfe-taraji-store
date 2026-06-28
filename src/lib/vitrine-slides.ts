/** Images `public/vitrine/slide-N.png` + lien produit catalogue. */
export const VITRINE_SLIDE_PRODUCT_SLUGS = [
  "t-shirt-enfant-gold-lines-2025",
  "maillot-exterieur-enfant-25-2026",
  "training-sans-manches-espérance-2025-édition-officielle",
  "chemise-old-school-taraji-cl24",
  "jogging-1919-25-2026",
] as const;

export function vitrineSlideSrc(index: number): string {
  return `/vitrine/slide-${index + 1}.png`;
}
