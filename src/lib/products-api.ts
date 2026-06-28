import { apiFetch, getApiBaseUrl } from "./api";

export type MenuProductRef = {
  sku: string;
  title: string;
  pathSlug: string;
};

export type MenuSubcategory = {
  key: string;
  label: string;
  products: MenuProductRef[];
};

export type MenuCategory = {
  key: string;
  label: string;
  subcategories: MenuSubcategory[];
};

export type ProductsMenuResponse = {
  categories: MenuCategory[];
};

export type PublicProduct = {
  sku: string;
  title: string;
  slug: string;
  pathSlug: string;
  /** Présent si le produit appartient à une collection (SKU listée dans l’admin). */
  collection?: { name: string };
  description: string;
  longDescription?: string;
  compositionCare?: string[];
  sizeFitLabel?: string;
  sizeFitText?: string;
  price: number;
  currency: string;
  mainCategory: string;
  subCategory: string;
  sizes: string[];
  colors: string[];
  stock: number;
  brand?: string;
  isFeatured: boolean;
  isNew: boolean;
  visible?: boolean;
  tags?: string[];
  imageUrl: string;
  imageGalleryUrls: string[];
  /** Chemins image par couleur (clés = entrées de `colors`). */
  imagesByColor?: Record<string, string[]>;
  sizeStock: { size: string; stock: number }[];
  /** Lignes type `"10 Nom"` pour flocage officiel (catalogue). */
  players?: string[];
  flocageImageUrl?: string;
  promoPrice?: number;
  promoLabel?: string;
  promoSavings?: number;
  promoPercentOff?: number;
  /** ISO date (liste catalogue, tri). */
  createdAt?: string;
};

/** Instantané stock BDD (panier) — aligné sur `POST /products/stock-snapshot`. */
export type ProductStockSnapshot = {
  sku: string;
  stock: number;
  sizeStock: { size: string; stock: number }[];
};

export async function fetchProductsMenu(): Promise<ProductsMenuResponse> {
  return apiFetch<ProductsMenuResponse>("/products/menu", { token: null, cache: "no-store" });
}

/** Catalogue public ; toujours relu côté serveur (Mongo), sans cache navigateur. */
export async function fetchProducts(): Promise<PublicProduct[]> {
  return apiFetch<PublicProduct[]>("/products", { token: null, cache: "no-store" });
}

export async function fetchProductByPath(pathSlug: string): Promise<PublicProduct> {
  const enc = encodeURIComponent(pathSlug);
  return apiFetch<PublicProduct>(`/products/by-path/${enc}`, { token: null, cache: "no-store" });
}

/** Stocks courants en base pour les SKU du panier (léger, sans tout le catalogue). */
export async function fetchStockSnapshot(skus: string[]): Promise<ProductStockSnapshot[]> {
  const uniq = [...new Set(skus.map((s) => s.trim()).filter(Boolean))];
  if (uniq.length === 0) return [];
  return apiFetch<ProductStockSnapshot[]>("/products/stock-snapshot", {
    method: "POST",
    body: JSON.stringify({ skus: uniq }),
    token: null,
    cache: "no-store",
  });
}

export function productImageSrc(imageUrlPath: string): string {
  const raw = imageUrlPath?.trim();
  if (!raw) return "";

  // Si l'API renvoie une URL absolue locale (ex. http://127.0.0.1:3001/assets/...)
  // on la ramène en chemin relatif pour éviter les proxys cassés vers localhost.
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.pathname.startsWith("/assets/")) {
        return `${parsed.pathname}${parsed.search}`;
      }
      return raw;
    } catch {
      return raw;
    }
  }

  const path = raw.startsWith("/") ? raw : `/${raw}`;
  if (path.startsWith("/assets/")) {
    return path;
  }
  return `${getApiBaseUrl()}${path}`;
}

/** Trouve la clé dans `imagesByColor` (insensible à la casse / espaces). */
export function matchProductColorKey(
  map: Record<string, string[]>,
  selectedColor: string,
): string | undefined {
  const t = selectedColor.trim().toLowerCase();
  for (const k of Object.keys(map)) {
    if (k.trim().toLowerCase() === t) return k;
  }
  return undefined;
}

/**
 * Liste d’URL d’images pour l’aperçu : variantes par couleur si définies, sinon galerie par défaut.
 */
export function productImagesForColorSelection(
  product: PublicProduct,
  selectedColor: string | null,
  resolveSrc: (path: string) => string,
): string[] {
  const main = resolveSrc(product.imageUrl);
  const rest = (product.imageGalleryUrls ?? [])
    .map((u) => resolveSrc(u))
    .filter(Boolean);
  const defaultList: string[] = [];
  if (main) defaultList.push(main);
  for (const u of rest) {
    if (!defaultList.includes(u)) defaultList.push(u);
  }

  const ibc = product.imagesByColor;
  if (!ibc || !selectedColor?.trim()) return defaultList;

  const key = matchProductColorKey(ibc, selectedColor);
  if (!key) return defaultList;
  const paths = ibc[key];
  if (!Array.isArray(paths) || paths.length === 0) return defaultList;

  const list = paths.map((p) => resolveSrc(p)).filter(Boolean);
  return list.length ? list : defaultList;
}

/** Chemin « brut » (comme `product.imageUrl`) pour panier / vignette — 1ʳᵉ image de la couleur. */
export function productPrimaryImagePathForColor(
  product: PublicProduct,
  selectedColor: string | null,
): string {
  const ibc = product.imagesByColor;
  if (ibc && selectedColor?.trim()) {
    const key = matchProductColorKey(ibc, selectedColor);
    if (key) {
      const arr = ibc[key];
      const first = arr?.[0]?.trim();
      if (first) return first.startsWith("/") ? first : `/${first}`;
    }
  }
  return product.imageUrl ?? "";
}
