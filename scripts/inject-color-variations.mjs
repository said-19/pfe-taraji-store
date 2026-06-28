import { readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const path = join(__dirname, "../data/products.json");

function splitSizeStockByColors(colors, sizeStock) {
  const n = colors.length;
  if (n === 0) return undefined;
  const rows = (sizeStock ?? [])
    .map((r) => ({
      size: String(r.size ?? "")
        .trim()
        .replace(/\s+/g, " "),
      stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
    }))
    .filter((r) => r.size);
  if (rows.length === 0) {
    return colors.map((color) => ({ color, stock: 0, sizeStock: [] }));
  }
  return colors.map((color, colorIdx) => {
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

const raw = JSON.parse(readFileSync(path, "utf8"));
let n = 0;
for (const item of raw.items ?? []) {
  const colors = item.colors ?? [];
  const sizeStock = item.sizeStock ?? [];
  if (colors.length > 0 && sizeStock.length > 0) {
    item.colorVariations = splitSizeStockByColors(colors, sizeStock);
    n += 1;
  } else {
    delete item.colorVariations;
  }
}
writeFileSync(path, JSON.stringify(raw, null, 2) + "\n", "utf8");
console.log(`colorVariations: ${n} produit(s) avec couleurs.`);
