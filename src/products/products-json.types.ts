export type CatalogJsonSizeStock = { size: string; stock: number };

/** Stock par couleur, avec detail par taille (variations) — uniquement si `colors` est non vide. */
export type CatalogJsonColorVariation = {
  color: string;
  /** Somme des `sizeStock` pour cette couleur. */
  stock: number;
  sizeStock: CatalogJsonSizeStock[];
};

export type CatalogJsonItem = {
  id?: string;
  reference?: string;
  mainCategory: string;
  subCategory: string;
  title: string;
  slug: string;
  description?: string;
  price: number;
  currency?: string;
  sizes?: string[];
  colors?: string[];
  /** Présent lorsque le produit a des couleurs : stock par couleur et par taille. */
  colorVariations?: CatalogJsonColorVariation[];
  stock?: number;
  sku: string;
  brand?: string;
  isFeatured?: boolean;
  isNew?: boolean;
  tags?: string[];
  sizeStock?: CatalogJsonSizeStock[];
  pathSlug?: string;
  longDescription?: string;
  compositionCare?: string[];
  sizeFitLabel?: string;
  sizeFitText?: string;
  player?: string[];
};

export type CatalogJsonFile = {
  items: CatalogJsonItem[];
};
