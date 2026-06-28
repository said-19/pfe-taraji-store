export type ColorVariationRow = {
  color: string;
  stock: number;
  sizeStock: { size: string; stock: number }[];
};

const normSize = (s: string) => s.trim().replace(/\s+/g, ' ');

/**
 * Répartit le stock agrégé par taille entre les couleurs (parts égales + reste sur les premières).
 */
export function splitSizeStockByColors(
  colors: string[],
  sizeStock: { size: string; stock: number }[],
): ColorVariationRow[] {
  const cc = colors.map((c) => normSize(String(c ?? ''))).filter(Boolean);
  const n = cc.length;
  if (n === 0) return [];
  const rows = (sizeStock ?? [])
    .map((r) => ({
      size: normSize(String(r.size ?? '')),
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

function parseSizeStockRows(raw: unknown): { size: string; stock: number }[] {
  if (!Array.isArray(raw)) return [];
  const out: { size: string; stock: number }[] = [];
  for (const item of raw) {
    if (item == null || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const size = normSize(String(o.size ?? ''));
    if (!size) continue;
    out.push({
      size,
      stock: Math.max(0, Math.floor(Number(o.stock) || 0)),
    });
  }
  return out;
}

/**
 * Vérifie que les variations recollent sur le sizeStock agrégé (somme par taille).
 */
export function validateColorVariations(
  colors: string[],
  aggregateSizeStock: { size: string; stock: number }[],
  v: ColorVariationRow[],
): boolean {
  const cc = colors.map((c) => normSize(String(c ?? ''))).filter(Boolean);
  if (cc.length === 0) return v.length === 0;
  if (v.length !== cc.length) return false;
  const byColor = new Set(v.map((r) => normSize(r.color)));
  for (const c of cc) {
    if (!byColor.has(c)) return false;
  }
  for (const row of aggregateSizeStock) {
    const want = normSize(row.size);
    if (!want) continue;
    const sum = v.reduce((a, col) => {
      const s = col.sizeStock.find((x) => normSize(x.size) === want);
      return a + (s ? Math.max(0, Math.floor(s.stock)) : 0);
    }, 0);
    if (sum !== row.stock) return false;
  }
  return true;
}

/** Normalise le JSON catalogue vers ColorVariationRow[]. */
export function colorVariationsFromJsonInput(
  raw: unknown,
  colors: string[],
  sizeStock: { size: string; stock: number }[],
): ColorVariationRow[] {
  const cc = colors.map((c) => normSize(String(c ?? ''))).filter(Boolean);
  if (cc.length === 0) return [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return splitSizeStockByColors(cc, sizeStock);
  }
  const parsed: ColorVariationRow[] = [];
  for (const item of raw) {
    if (item == null || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const color = normSize(String(o.color ?? ''));
    if (!cc.includes(color)) continue;
    const ss = parseSizeStockRows(o.sizeStock);
    const lineStock = ss.reduce((a, r) => a + r.stock, 0);
    parsed.push({
      color,
      stock:
        o.stock != null
          ? Math.max(0, Math.floor(Number(o.stock) || 0))
          : lineStock,
      sizeStock: ss,
    });
  }
  const byColor = new Map(parsed.map((r) => [r.color, r]));
  const ordered: ColorVariationRow[] = [];
  for (const c of cc) {
    const r = byColor.get(c);
    if (!r) {
      return splitSizeStockByColors(cc, sizeStock);
    }
    ordered.push(r);
  }
  if (validateColorVariations(cc, sizeStock, ordered)) {
    return ordered.map((r) => ({
      color: r.color,
      stock: r.sizeStock.reduce((a, x) => a + x.stock, 0),
      sizeStock: r.sizeStock,
    }));
  }
  return splitSizeStockByColors(cc, sizeStock);
}
