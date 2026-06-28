import type { CartLine } from "../contexts/cart-context";
import { cartLineKey } from "../contexts/cart-context";
/** Champs stock / tailles (catalogue ou instantané Mongo). */
export type ProductStockShape = {
  stock: number;
  sizeStock: { size: string; stock: number }[];
};
export function normProductSize(s: string): string {
  return String(s ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Quantité disponible pour une ligne panier / une taille.
 * Avec `sizeStock` en base mais sans taille sur la ligne : somme des stocks (aligné sur l’API commande).
 */
export function availableStockForCartLine(
  product: ProductStockShape | undefined,
  size: string | null | undefined,
): number {
  if (!product) return 0;
  const rows = (product.sizeStock ?? [])
    .map((r) => ({
      sz: normProductSize(String(r.size ?? "")),
      stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
    }))
    .filter((r) => r.sz);
  if (rows.length > 0) {
    if (size?.trim()) {
      const key = normProductSize(size);
      const row = rows.find((r) => r.sz === key);
      return row?.stock ?? 0;
    }
    return rows.reduce((a, r) => a + r.stock, 0);
  }
  return Math.max(0, product.stock ?? 0);
}

export function hasSizeStockMatrix(product: ProductStockShape): boolean {
  return (product.sizeStock ?? []).some((r) => normProductSize(String(r.size ?? "")));
}

export type CartLineStockInfo = {
  key: string;
  sku: string;
  title: string;
  available: number;
  requested: number;
  missingProduct: boolean;
  /** Stock 0 pour cette référence / taille */
  isRupture: boolean;
  /** Quantité panier > stock disponible (> 0) */
  isInsufficient: boolean;
};

export function cartLinesStockInfo(
  lines: CartLine[],
  products: ({ sku: string } & ProductStockShape)[],
): CartLineStockInfo[] {
  const bySku = new Map<string, ProductStockShape>();
  for (const p of products) {
    bySku.set(p.sku.trim().toLowerCase(), p);
  }

  return lines.map((line) => {
    const p = bySku.get(line.sku.trim().toLowerCase());
    const missingProduct = !p;
    const available = availableStockForCartLine(p, line.size);
    const requested = line.qty;
    const isRupture = missingProduct || available <= 0;
    const isInsufficient = !missingProduct && available > 0 && requested > available;
    return {
      key: cartLineKey(line),
      sku: line.sku,
      title: line.title,
      available,
      requested,
      missingProduct,
      isRupture,
      isInsufficient,
    };
  });
}

export function cartHasStockBlockers(infos: CartLineStockInfo[]): boolean {
  return infos.some((i) => i.isRupture || i.isInsufficient);
}
