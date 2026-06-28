import type { MenuCategory, PublicProduct } from "./products-api";

export type CatalogueAnchorRow = { main: string; subs: string[] };

export function buildCatalogueAnchorRowsFromMenu(
  categories: MenuCategory[],
): CatalogueAnchorRow[] {
  return categories.map((cat) => ({
    main: cat.key,
    subs: cat.subcategories.map((s) => s.key),
  }));
}

export function buildCatalogueAnchorRows(products: PublicProduct[]): CatalogueAnchorRow[] {
  const anchors = new Map<string, Set<string>>();
  for (const p of products) {
    if (!anchors.has(p.mainCategory)) anchors.set(p.mainCategory, new Set());
    anchors.get(p.mainCategory)!.add(p.subCategory);
  }
  return [...anchors.entries()].map(([main, subs]) => ({
    main,
    subs: [...subs],
  }));
}

export function mergeCatalogueAnchorRows(
  fromMenu: CatalogueAnchorRow[],
  fromProducts: CatalogueAnchorRow[],
): CatalogueAnchorRow[] {
  if (fromMenu.length > 0) return fromMenu;
  return fromProducts;
}
