import { FeedbackSection } from "../components/feedback-section";
import { HomeHashScroll } from "../components/home-hash-scroll";
import { HomeMatchEventBanner } from "../components/home-match-event-banner";
import { HomeMarketingBanner } from "../components/home-marketing-banner";
import { HomeDownloadsMarquee } from "../components/home-downloads-marquee";
import { HomeCollectionsStrip } from "../components/home-collections-strip";
import { HomePromoStrip } from "../components/home-promo-strip";
import { HomeTarajiStrip } from "../components/home-taraji-strip";
import { HomeSpendingLeaders } from "../components/home-spending-leaders";
import { TestimonialsSection } from "../components/testimonials-section";
import {
  fetchCollectionBySlug,
  fetchPublicCollections,
  fetchSpendingLeaders,
  type HomeHeroSlide,
  type SitePublicLayout,
} from "../lib/site-api";
import {
  HOME_BLOCK_CAROUSEL,
  HOME_BLOCK_MATCH_EVENT,
  isHeroHomeBlockId,
  normalizeHomeBlockOrder,
} from "../lib/home-block-order";
import { fetchActiveMatchEvent } from "../lib/match-events-api";
import { isFlocageOfferedToClient } from "../lib/jersey-flocage";
import type { PublicProduct } from "../lib/products-api";

export const dynamic = "force-dynamic";

async function loadProducts(): Promise<PublicProduct[]> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}/products`, { cache: "no-store" });
    if (!res.ok) return [];
    return (await res.json()) as PublicProduct[];
  } catch {
    return [];
  }
}

async function loadBestsellers(): Promise<PublicProduct[]> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}/site/bestsellers`, { cache: "no-store" });
    if (!res.ok) return [];
    return (await res.json()) as PublicProduct[];
  } catch {
    return [];
  }
}

async function loadSiteLayout(): Promise<SitePublicLayout> {
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
    "http://127.0.0.1:3001";
  try {
    const res = await fetch(`${base}/site/layout`, { cache: "no-store" });
    if (!res.ok)
      return {
        homeGalleryImages: [],
        homeAmbianceGalleryImages: [],
        homeHeroSlides: [],
        headerMessage: "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
        headerMessages: ["Taraji Store — boutique officielle de l’Espérance Sportive de Tunis"],
        homeFeaturedSkus: [],
        headerNav: [],
      };
    const data = (await res.json()) as SitePublicLayout;
    return {
      homeGalleryImages: Array.isArray(data.homeGalleryImages) ? data.homeGalleryImages : [],
      homeAmbianceGalleryImages: Array.isArray(data.homeAmbianceGalleryImages)
        ? data.homeAmbianceGalleryImages
        : [],
      homeHeroSlides: Array.isArray(data.homeHeroSlides) ? data.homeHeroSlides : [],
      homeBlockOrder: Array.isArray(data.homeBlockOrder) ? data.homeBlockOrder : undefined,
      headerMessage:
        typeof data.headerMessage === "string" && data.headerMessage.trim()
          ? data.headerMessage.trim()
          : "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
      headerMessages:
        Array.isArray(data.headerMessages) && data.headerMessages.length > 0
          ? data.headerMessages
          : [
              typeof data.headerMessage === "string" && data.headerMessage.trim()
                ? data.headerMessage.trim()
                : "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
            ],
      homeFeaturedSkus: Array.isArray(data.homeFeaturedSkus) ? data.homeFeaturedSkus : [],
      headerNav: Array.isArray(data.headerNav) ? data.headerNav : [],
    };
  } catch {
    return {
      homeGalleryImages: [],
      homeAmbianceGalleryImages: [],
      homeHeroSlides: [],
      headerMessage: "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
      headerMessages: ["Taraji Store — boutique officielle de l’Espérance Sportive de Tunis"],
      homeFeaturedSkus: [],
      headerNav: [],
    };
  }
}

/** Une bannière marketing par diapositive (pas de carrousel groupé). */
function HeroBannerList({
  slides,
  ariaLabel,
}: {
  slides: HomeHeroSlide[];
  ariaLabel: string;
}) {
  if (slides.length === 0) return null;
  return (
    <>
      {slides.map((s) => (
        <HomeMarketingBanner
          key={s.id}
          slides={[s]}
          variant="section"
          aria-label={ariaLabel}
        />
      ))}
    </>
  );
}

function pickProductsBySkuOrder(products: PublicProduct[], skus: string[]): PublicProduct[] {
  const map = new Map(products.map((p) => [p.sku, p]));
  const out: PublicProduct[] = [];
  for (const sku of skus) {
    const s = sku.trim();
    if (!s) continue;
    const p = map.get(s);
    if (p) out.push(p);
  }
  return out;
}

/** Produits filtrés pour une bannière « rayon » (ordre fixe des blocs accueil, #7). */
function productsForCatalogRayonSlide(s: HomeHeroSlide, all: PublicProduct[]): PublicProduct[] {
  if (s.linkTarget === "catalog_main") {
    const m = s.catalogMainKey?.trim();
    if (!m) return all;
    return all.filter((p) => p.mainCategory === m);
  }
  if (s.linkTarget === "catalog_sub") {
    const m = s.catalogMainKey?.trim();
    const sub = s.catalogSubKey?.trim();
    if (!m) return [];
    let list = all.filter((p) => p.mainCategory === m);
    if (sub) list = list.filter((p) => p.subCategory === sub);
    return list;
  }
  return [];
}

export default async function HomePage() {
  const [products, bestsellers, spendingLeaders, siteLayout, publicCollections, activeMatchEvent] =
    await Promise.all([
    loadProducts(),
    loadBestsellers(),
    fetchSpendingLeaders(),
    loadSiteLayout(),
    fetchPublicCollections(),
    fetchActiveMatchEvent(),
  ]);

  const featured = pickProductsBySkuOrder(products, siteLayout.homeFeaturedSkus);
  const nouveautesList = products.filter((p) => p.isNew);
  const flocageProducts = products.filter(isFlocageOfferedToClient);

  const heroSlides = siteLayout.homeHeroSlides ?? [];
  const homeBlockOrder = normalizeHomeBlockOrder(
    siteLayout.homeBlockOrder,
    heroSlides.map((s) => s.id),
  );
  const matchBlockIdx = homeBlockOrder.indexOf(HOME_BLOCK_MATCH_EVENT);
  const carouselBlockIdx = homeBlockOrder.indexOf(HOME_BLOCK_CAROUSEL);
  const carouselAfterMatch =
    activeMatchEvent &&
    matchBlockIdx >= 0 &&
    carouselBlockIdx > matchBlockIdx;
  const promoProducts = products.filter(
    (p) => p.promoPrice != null && p.price != null && p.promoPrice < p.price,
  );

  const collectionSlugs = [
    ...new Set(
      heroSlides
        .filter((s) => s.linkTarget === "collection")
        .map((s) => s.collectionSlug?.trim().toLowerCase())
        .filter((x): x is string => Boolean(x)),
    ),
  ];
  const collectionProductsBySlug = new Map<string, PublicProduct[]>();
  await Promise.all(
    collectionSlugs.map(async (slug) => {
      try {
        const c = await fetchCollectionBySlug(slug);
        collectionProductsBySlug.set(slug, c.products ?? []);
      } catch {
        collectionProductsBySlug.set(slug, []);
      }
    }),
  );

  const bestsellersStrip = bestsellers;
  const firstFeaturedId = heroSlides.find((s) => s.linkTarget === "featured")?.id;

  function productsForSlide(slide: HomeHeroSlide): PublicProduct[] {
    switch (slide.linkTarget) {
      case "catalogue":
        return products;
      case "nouveautes":
        return nouveautesList;
      case "promo":
        return promoProducts;
      case "featured":
        return featured;
      case "bestsellers":
        return bestsellersStrip;
      case "flocage":
        return flocageProducts;
      case "catalog_main":
      case "catalog_sub":
        return productsForCatalogRayonSlide(slide, products);
      case "collection": {
        const slug = slide.collectionSlug?.trim().toLowerCase();
        return slug ? collectionProductsBySlug.get(slug) ?? [] : [];
      }
      default:
        return [];
    }
  }

  function slideTitle(slide: HomeHeroSlide): string {
    switch (slide.linkTarget) {
      case "catalogue":
        return "Catalogue";
      case "nouveautes":
        return "Nouveautés";
      case "promo":
        return "Promotions";
      case "featured":
        return "Sélection officielle";
      case "bestsellers":
        return "Meilleures ventes";
      case "flocage":
        return "Flocage";
      case "collection":
        return "Collection";
      case "catalog_main":
      case "catalog_sub":
        return "Rayon";
      default:
        return "Produits";
    }
  }

  const heroById = new Map(heroSlides.map((s) => [s.id, s]));
  let heroStripFallbackShown = false;

  function renderHomeBlock(blockId: string) {
    if (blockId === HOME_BLOCK_MATCH_EVENT) {
      return activeMatchEvent ? (
        <HomeMatchEventBanner key={blockId} event={activeMatchEvent} />
      ) : null;
    }
    if (blockId === HOME_BLOCK_CAROUSEL) {
      return (
        <HomeDownloadsMarquee
          key={blockId}
          variant={carouselAfterMatch ? "after-event" : "embedded"}
          images={siteLayout.homeAmbianceGalleryImages ?? []}
        />
      );
    }
    if (isHeroHomeBlockId(blockId)) {
      const slide = heroById.get(blockId.slice(5));
      if (!slide) return null;
      const prodsRaw = productsForSlide(slide);
      const prods = prodsRaw.length > 0 ? prodsRaw : products.slice(0, 12);
      const isFeaturedAnchor = slide.id === firstFeaturedId;
      return (
        <div key={blockId}>
          <HeroBannerList slides={[slide]} ariaLabel={slideTitle(slide)} />
          {isFeaturedAnchor ? (
            <>
              <div
                id="selection-officielle"
                tabIndex={-1}
                className="h-1 w-full shrink-0 scroll-smooth outline-none"
                aria-hidden
              />
              <div
                id="selection-officielle-produits"
                tabIndex={-1}
                className="scroll-mt-28 md:scroll-mt-32 h-1 w-full shrink-0 scroll-smooth outline-none"
                aria-hidden
              />
            </>
          ) : null}
          {prods.length > 0 ? (
            <HomeTarajiStrip belowHero title={slideTitle(slide)} variant="dark" products={prods} />
          ) : null}
        </div>
      );
    }
    return null;
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <HomeHashScroll />
      <HomePromoStrip message="" />

      {homeBlockOrder.map((blockId) => {
        const node = renderHomeBlock(blockId);
        if (node && isHeroHomeBlockId(blockId)) heroStripFallbackShown = true;
        return node;
      })}

      {heroSlides.length === 0 && !heroStripFallbackShown && products.length > 0 ? (
        <HomeTarajiStrip
          title="Catalogue accueil"
          variant="dark"
          products={products}
          compactTop
        />
      ) : null}

      <HomeCollectionsStrip collections={publicCollections} />

      <HomeSpendingLeaders leaders={spendingLeaders} />

      <div className="py-2 md:py-4">
        <TestimonialsSection />
      </div>

      <FeedbackSection />
    </div>
  );
}
