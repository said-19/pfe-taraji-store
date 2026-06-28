import { apiFetch } from "./api";
import { productImageSrc, type PublicProduct } from "./products-api";

export type FooterLink = { label: string; href: string };

export type BoutiqueLocation = {
  /** Présent après enregistrement (URL /nos-boutiques/[id]) */
  id?: string;
  name: string;
  imageUrl: string;
  address: string;
  hours: string;
  mapEmbedUrl?: string;
  directionsUrl?: string;
};

export type SiteFooterPayload = {
  brandLine: string;
  shopLinks: FooterLink[];
  socialHeading: string;
  socialLinks: FooterLink[];
  infoHeading: string;
  infoLinks: FooterLink[];
  contactHeading: string;
  phone: string;
  email: string;
  accountHeading: string;
  accountLinks: FooterLink[];
  boutiques: BoutiqueLocation[];
  newsletterTitle: string;
  newsletterConsentText: string;
  legalCgvHtml: string;
  legalPrivacyHtml: string;
  legalLivraisonHtml: string;
};

export async function fetchSiteFooter(): Promise<SiteFooterPayload> {
  return apiFetch<SiteFooterPayload>("/site/footer", {
    method: "GET",
    token: null,
    cache: "no-store",
  });
}

/** URL affichable pour la photo d’une boutique (CMS). Même logique que les produits : `/assets/` via rewrite Next. */
export function boutiqueImageSrc(url: string): string {
  const u = url.trim();
  if (!u) return "";
  const path = u.startsWith("/") ? u : `/${u}`;
  if (path.startsWith("/assets/")) return path;
  return productImageSrc(u);
}

export type PublicCollection = {
  name: string;
  description: string;
  imageUrl: string;
  products: import("./products-api").PublicProduct[];
};

/** Liste page d’accueil (lien : `/collection/{slug}`). */
export type PublicCollectionSummary = {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  productCount: number;
};

/**
Liste des collections. Même schéma que `/site/bestsellers` (`GET /site/collections`) pour éviter les soucis de routage ; repli sur `/collections`.
 */
export async function fetchPublicCollections(): Promise<PublicCollectionSummary[]> {
  if (typeof window !== "undefined") {
    try {
      const data = await apiFetch<PublicCollectionSummary[]>("/site/collections", {
        method: "GET",
        token: null,
        cache: "no-store",
      });
      return Array.isArray(data) ? data : [];
    } catch {
      try {
        const data = await apiFetch<PublicCollectionSummary[]>("/collections", {
          method: "GET",
          token: null,
          cache: "no-store",
        });
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    }
  }
  const base =
    process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";
  const urls = [`${base}/site/collections`, `${base}/collections`];
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      const data = (await res.json()) as unknown;
      if (Array.isArray(data)) return data as PublicCollectionSummary[];
    } catch {
      /* suivant */
    }
  }
  return [];
}

export async function fetchCollectionBySlug(slug: string): Promise<PublicCollection> {
  return apiFetch<PublicCollection>(`/collections/${encodeURIComponent(slug)}`, {
    method: "GET",
    token: null,
  });
}

export async function fetchSiteBestsellers(): Promise<PublicProduct[]> {
  return apiFetch<PublicProduct[]>("/site/bestsellers", { method: "GET", token: null });
}

export type SpendingLeaderRow = {
  name: string;
  totalSpent: number;
  orderCount: number;
  totalItems: number;
};

export async function fetchSpendingLeaders(): Promise<SpendingLeaderRow[]> {
  try {
    const data = await apiFetch<{ leaders?: SpendingLeaderRow[] }>("/site/spending-leaders", {
      method: "GET",
      token: null,
    });
    const list = Array.isArray(data.leaders) ? data.leaders : [];
    return list.map((row) => ({
      name: row.name,
      totalSpent: typeof row.totalSpent === "number" ? row.totalSpent : 0,
      orderCount: typeof row.orderCount === "number" ? row.orderCount : 0,
      totalItems: typeof row.totalItems === "number" ? row.totalItems : 0,
    }));
  } catch {
    return [];
  }
}

export async function submitSiteNewsletter(body: {
  email: string;
  consent: boolean;
}): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>("/site/newsletter", {
    method: "POST",
    body: JSON.stringify(body),
    token: null,
  });
}

export async function submitSiteFeedback(body: {
  fullName: string;
  phone: string;
  email: string;
  message: string;
}): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>("/site/feedback", {
    method: "POST",
    body: JSON.stringify(body),
    token: null,
  });
}

export async function fetchSiteLegal(): Promise<{
  cgv: string;
  confidentialite: string;
  livraison: string;
}> {
  return apiFetch<{
    cgv: string;
    confidentialite: string;
    livraison: string;
  }>("/site/legal", { method: "GET", token: null });
}

/** Édition admin — menu et galerie accueil. */
export type SiteLayoutNavSub = {
  id: string;
  label: string;
  visible: boolean;
  subKey?: string;
  customHref?: string;
  /** Slug collection — lien `/collection/{slug}` (hors lien perso). */
  collectionSlug?: string;
};

export type SiteLayoutNavCategory = {
  id: string;
  label: string;
  visible: boolean;
  mainKey?: string;
  customHref?: string;
  collectionSlug?: string;
  subcategories: SiteLayoutNavSub[];
};

export type HomeHeroLinkTarget =
  | "nouveautes"
  | "bestsellers"
  | "catalogue"
  | "collection"
  | "promo"
  | "featured"
  | "catalog_main"
  | "catalog_sub"
  | "flocage";

export type HomeHeroSlide = {
  id: string;
  imageUrl: string;
  kicker?: string;
  title: string;
  buttonLabel: string;
  linkTarget: HomeHeroLinkTarget;
  collectionSlug?: string;
  /** Clés rayon catalogue (`/catalogue?main=` / `&sub=`). */
  catalogMainKey?: string;
  catalogSubKey?: string;
  /** false = masquée sur l’accueil public (édition admin inchangée). */
  visible?: boolean;
};

export type AuthVitrineImages = {
  login?: string;
  register?: string;
  forgotPassword?: string;
  resetPassword?: string;
};

export type SiteLayoutPayload = {
  homeGalleryImages: string[];
  /** Carrousel horizontal « Ambiance stade & supporters ». */
  homeAmbianceGalleryImages: string[];
  homeCollectionsPlacement?: "after_gallery" | "after_hero" | "after_sections" | "before_testimonials";
  headerMessage: string;
  headerMessages: string[];
  homeFeaturedSkus: string[];
  cartGoalEnabled?: boolean;
  cartGoalType?: "free_shipping" | "discount";
  cartGoalTargetTnd?: number;
  cartGoalRewardValue?: number;
  cartGoalRewardLabel?: string;
  cartTitle?: string;
  promoCodes?: {
    code: string;
    discountTnd?: number;
    discountPercent?: number;
    active?: boolean;
    targetSkus?: string[];
    targetMainCategories?: string[];
    targetSubCategories?: string[];
    targetCollections?: string[];
  }[];
  homeHeroSlides: HomeHeroSlide[];
  /** Ordre accueil : `carousel`, `match_event`, `hero:{id}`. */
  homeBlockOrder?: string[];
  navCategories: SiteLayoutNavCategory[];
  authVitrineImages?: AuthVitrineImages;
};

export type SitePublicHeaderNavItem = {
  key: string;
  label: string;
  href: string;
  subcategories: Array<{ key: string; label: string; href: string }>;
};

export type SitePublicLayout = {
  homeGalleryImages: string[];
  homeAmbianceGalleryImages: string[];
  homeCollectionsPlacement?: "after_gallery" | "after_hero" | "after_sections" | "before_testimonials";
  homeHeroSlides: HomeHeroSlide[];
  homeBlockOrder?: string[];
  headerMessage: string;
  headerMessages: string[];
  homeFeaturedSkus: string[];
  cartGoalEnabled?: boolean;
  cartGoalType?: "free_shipping" | "discount";
  cartGoalTargetTnd?: number;
  cartGoalRewardValue?: number;
  cartGoalRewardLabel?: string;
  cartTitle?: string;
  headerNav: SitePublicHeaderNavItem[];
  authVitrineImages?: AuthVitrineImages;
};

export async function validateCouponCode(
  code: string,
  subtotalTnd: number,
  items?: { sku: string; qty: number; unitPrice: number }[],
): Promise<{ valid: boolean; discountTnd: number; message?: string }> {
  return apiFetch<{ valid: boolean; discountTnd: number; message?: string }>("/site/validate-coupon", {
    method: "POST",
    body: JSON.stringify({ code: code.trim(), subtotalTnd, items }),
    token: null,
  });
}

export async function fetchSiteLayoutPublic(): Promise<SitePublicLayout> {
  try {
    return await apiFetch<SitePublicLayout>("/site/layout", {
      method: "GET",
      token: null,
      cache: "no-store",
    });
  } catch {
    return {
      homeGalleryImages: [],
      homeAmbianceGalleryImages: [],
      homeCollectionsPlacement: "before_testimonials",
      homeHeroSlides: [],
      headerMessage: "Taraji Store — boutique officielle de l’Espérance Sportive de Tunis",
      headerMessages: ["Taraji Store — boutique officielle de l’Espérance Sportive de Tunis"],
      homeFeaturedSkus: [],
      cartGoalEnabled: false,
      cartGoalType: "free_shipping",
      cartGoalTargetTnd: 120,
      cartGoalRewardValue: 0,
      cartGoalRewardLabel: "",
      cartTitle: "Panier",
      headerNav: [],
      authVitrineImages: {},
    };
  }
}

/** URL du bouton CTA d’une bannière hero (accueil). */
export function homeHeroSlideHref(
  slide: Pick<HomeHeroSlide, "linkTarget" | "collectionSlug" | "catalogMainKey" | "catalogSubKey">,
): string {
  switch (slide.linkTarget) {
    case "nouveautes":
      return "/catalogue?nouveautes=1";
    case "bestsellers":
      return "/catalogue?meilleures=1";
    case "catalogue":
      return "/catalogue";
    case "promo":
      /** Catalogue filtré — fiable partout (évite ancre dans la même bannière = scroll nul). */
      return "/catalogue?promo=1";
    case "featured":
      /** Page catalogue dédiée — même design que les autres destinations de bannières. */
      return "/catalogue?featured=1";
    case "flocage":
      return "/maillots-personnalisables";
    case "catalog_main": {
      const m = slide.catalogMainKey?.trim();
      return m ? `/catalogue?main=${encodeURIComponent(m)}` : "/catalogue";
    }
    case "catalog_sub": {
      const m = slide.catalogMainKey?.trim();
      const sub = slide.catalogSubKey?.trim();
      if (!m) return "/catalogue";
      if (!sub) return `/catalogue?main=${encodeURIComponent(m)}`;
      return `/catalogue?main=${encodeURIComponent(m)}&sub=${encodeURIComponent(sub)}`;
    }
    case "collection": {
      const s = slide.collectionSlug?.trim();
      return s ? `/collection/${encodeURIComponent(s)}` : "/collections";
    }
    default:
      return "/catalogue";
  }
}

/** URL affichable pour une image galerie accueil (upload CMS). */
export function homeGalleryImageSrc(url: string): string {
  const u = url.trim();
  if (!u) return "";
  const path = u.startsWith("/") ? u : `/${u}`;
  if (path.startsWith("/assets/")) return path;
  return productImageSrc(u);
}
