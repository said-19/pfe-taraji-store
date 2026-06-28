const COLORS: Record<string, string> = {
  noir: "#111827",
  black: "#111827",
  blanc: "#f9fafb",
  white: "#f9fafb",
  rouge: "#b91c1c",
  red: "#b91c1c",
  jaune: "#eab308",
  yellow: "#eab308",
  bleu: "#1d4ed8",
  blue: "#1d4ed8",
  navy: "#1e3a5f",
  vert: "#15803d",
  green: "#15803d",
  or: "#ca8a04",
  gold: "#ca8a04",
  gris: "#9ca3af",
  grey: "#9ca3af",
  gray: "#9ca3af",
  rose: "#ec4899",
  pink: "#ec4899",
  orange: "#ea580c",
  violet: "#7c3aed",
  purple: "#7c3aed",
  beige: "#d6c4a8",
  marron: "#78350f",
  brown: "#78350f",
  bordeaux: "#7f1d1d",
  burgundy: "#7f1d1d",
  argent: "#cbd5e1",
  silver: "#cbd5e1",
  multicolore: "linear-gradient(90deg,#e11,#ea0,#2a2)",
  multicolor: "linear-gradient(90deg,#e11,#ea0,#2a2)",
};

export function colorNameToCss(name: string): string {
  const t = name.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(t)) return t;
  const k = t.toLowerCase().replace(/\s+/g, "_");
  return COLORS[k] ?? "#d4d4d8";
}

export function formatColorLabel(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
