/**
 * Découpe un bloc HTML continu en plusieurs <p> lorsque des sections du type
 * « 1. Titre » (chiffre + point + espace + majuscule) se suivent dans le même paragraphe.
 * Évite de couper des expressions du type « article 1. du … » (minuscule après le point).
 */
const NUMBERED_SECTION_SPLIT =
  /\s+(?=\d{1,2}\.\s+[A-ZÀÂÄÉÈÊËÎÏÔÙÛÜÇ«"(])/gu;

function splitBlockIntoParagraphs(inner: string): string {
  const trimmed = inner.trim();
  if (!trimmed) return inner;
  const parts = trimmed
    .split(NUMBERED_SECTION_SPLIT)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (parts.length <= 1) return inner;
  return parts.map((p) => `<p>${p}</p>`).join("\n");
}

export function formatLegalNumberedSectionsHtml(html: string): string {
  const raw = html.trim();
  if (!raw) return html;

  const pTagRe = /<p(\s[^>]*)?>([\s\S]*?)<\/p>/gi;
  let replacedAny = false;
  const out = raw.replace(pTagRe, (full, attrs: string | undefined, inner: string) => {
    const split = splitBlockIntoParagraphs(inner);
    if (split === inner) return full;
    replacedAny = true;
    return split;
  });

  if (replacedAny) return out;

  // Pas de <p> : souvent une seule <div>…</div> ou texte brut
  if (!/<p\b/i.test(raw)) {
    const divOnly = /^<div(\s[^>]*)?>([\s\S]*?)<\/div>$/i.exec(raw.trim());
    if (divOnly) {
      const inner = divOnly[2];
      const split = splitBlockIntoParagraphs(inner);
      if (split !== inner && split.includes("</p>")) {
        return `<div${divOnly[1] ?? ""}>${split}</div>`;
      }
    }
    if (!/<[a-z]/i.test(raw)) {
      const split = splitBlockIntoParagraphs(raw.trim());
      if (split !== raw.trim() && split.includes("</p>")) return split;
    }
  }

  return raw;
}
