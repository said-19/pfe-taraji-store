import type { PublicProduct } from "./products-api";
import { VITRINE_SLIDE_PRODUCT_SLUGS } from "./vitrine-slides";

export type HeroSlideLink = {
  pathSlug: string;
  title?: string;
};

export function buildHeroSlides(products: PublicProduct[]): HeroSlideLink[] {
  return VITRINE_SLIDE_PRODUCT_SLUGS.map((slug) => {
    const p = products.find((x) => x.pathSlug === slug);
    return { pathSlug: slug, title: p?.title };
  });
}
