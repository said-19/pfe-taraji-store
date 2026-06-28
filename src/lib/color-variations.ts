export type ColorVariationRow = {
  color: string;
  stock: number;
  sizeStock: { size: string; stock: number }[];
};

const normSize = (s: string) => s.trim().replace(/\s+/g, " ");

/** Même logique que le backend : répartition du stock par taille entre les couleurs. */
export function splitSizeStockByColors(
  colors: string[],
  sizeStock: { size: string; stock: number }[],
): ColorVariationRow[] {
  const cc = colors.map((c) => normSize(String(c ?? ""))).filter(Boolean);
  const n = cc.length;
  if (n === 0) return [];
  const rows = (sizeStock ?? [])
    .map((r) => ({
      size: normSize(String(r.size ?? "")),
      stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
    }))
    .filter((r) => r.size);
  if (rows.length === 0) {
    return cc.map((color) => ({ color, stock: 0, sizeStock: [] }));
  }
  return cc.map((color, colorIdx) => {
    const perSize = rows.map((row) => {
      const total = row.stock;
      const base = Math.floor(total / n);
      const rem = total % n;
      const stock = base + (colorIdx < rem ? 1 : 0);
      return { size: row.size, stock };
    });
    const stock = perSize.reduce((a, r) => a + r.stock, 0);
    return { color, stock, sizeStock: perSize };
  });
}
