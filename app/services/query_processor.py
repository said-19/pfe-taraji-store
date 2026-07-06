from __future__ import annotations

import re
from dataclasses import dataclass

from app.catalog_labels import (
    CATEGORY_KEYWORDS,
    PRODUCT_TYPE_TERMS,
    QUERY_SYNONYMS,
    SUB_CATEGORY_KEYWORDS,
)
from app.services.derja_normalizer import (
    enrich_colors_for_search,
    prepare_user_message,
)

_AGE_MARKERS = ("enfant", "bébé", "bebe", "junior", "kids", "jeune", "petit")
_AGE_SUB_CATEGORIES = frozenset({"enfant", "bebe"})


def _mentions_children(text: str) -> bool:
    lower = text.lower()
    return any(marker in lower for marker in _AGE_MARKERS)


@dataclass
class ParsedQuery:
    original: str
    expanded: str
    main_category: str | None
    sub_category: str | None
    product_type: str | None
    max_price: float | None
    color: str | None
    color_fr: str | None
    keywords: list[str]
    normalized_from_derja: bool = False
    strict_catalog: bool = False
    showcase: str | None = None  # promo | nouveautes | bestsellers | collection
    collection_slug: str | None = None


def _extract_max_price(text: str) -> tuple[str, float | None]:
    patterns = [
        r"(?:moins de|max|maximum|jusqu'?à|budget)\s*(\d+)\s*(?:dt|dinar|tnd)?",
        r"(\d+)\s*(?:dt|dinar|tnd)\s*(?:max|maximum)?",
        r"(?:combien|prix)\s*(?:\w+\s*){0,3}(\d+)\s*(?:dt|dinar|tnd)?",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.I)
        if m:
            price = float(m.group(1))
            cleaned = text[: m.start()] + text[m.end() :]
            return cleaned.strip(), price
    return text, None


def _extract_size(text: str) -> str | None:
    m = re.search(
        r"\btaille\s*(xs|s|m|l|xl|xxl|xxxl|2xl|3xl)\b",
        text,
        re.I,
    )
    if m:
        return m.group(1).upper()
    m2 = re.search(r"\b(xs|s|m|l|xl|xxl|xxxl)\b", text, re.I)
    return m2.group(1).upper() if m2 else None


def _detect_sub_category(text: str) -> str | None:
    lower = text.lower()
    for phrase, key in sorted(
        SUB_CATEGORY_KEYWORDS.items(), key=lambda x: len(x[0]), reverse=True
    ):
        if phrase in lower:
            return key
    return None


def _detect_main_category(text: str, sub_cat: str | None) -> str | None:
    if sub_cat:
        if sub_cat in (
            "maillots_domicile",
            "maillots_exterieur",
            "maillots_third",
            "tenues_domiciles",
            "tenues_exterieures",
            "tenues_match",
            "tenues_handball",
            "tenues_de_gardien",
        ):
            return "tenues_de_match"
        if sub_cat in ("training", "prematch", "survetements", "jogging"):
            return "team_wear"
        if sub_cat in ("tshirts_polos", "sweats_hoodies", "vestes", "vestes_doudounes", "pantalons_shorts"):
            return "mode"
        if sub_cat in ("chaussures", "sacs", "bonnets_echarpes", "autres_accessoires"):
            return "accessoires"
        if sub_cat in ("enfant", "bebe"):
            return "enfants_bebes"

    lower = text.lower()
    for kw, cat in sorted(CATEGORY_KEYWORDS.items(), key=lambda x: len(x[0]), reverse=True):
        if kw in lower:
            return cat
    return None


def _detect_product_type(text: str) -> str | None:
    lower = text.lower()
    for ptype, terms in sorted(
        PRODUCT_TYPE_TERMS.items(), key=lambda x: len(x[0]), reverse=True
    ):
        if ptype in lower:
            return ptype
        for t in terms:
            if t in lower:
                return ptype
    return None


def expand_query(text: str) -> str:
    lower = text.lower()
    extras: list[str] = []
    for term, syns in QUERY_SYNONYMS.items():
        if term in lower:
            extras.extend(syns)
    base = text
    if extras:
        base = f"{text}. {' '.join(dict.fromkeys(extras))}"
    return enrich_colors_for_search(base)


def _detect_showcase(text: str) -> tuple[str | None, str | None]:
    """Détecte bannière vitrine (promo, nouveautés, bestsellers, collection)."""
    lower = text.lower()
    if any(
        w in lower
        for w in (
            "meilleure vente",
            "meilleures ventes",
            "best seller",
            "bestseller",
            "best-seller",
            "top vente",
            "plus vendu",
            "les plus vendus",
        )
    ):
        return "bestsellers", None
    if any(
        w in lower
        for w in (
            "nouveauté",
            "nouveautes",
            "nouveautés",
            "nouveau produit",
            "nouveaux produits",
            "new arrival",
            "nouveau",
        )
    ) and "promo" not in lower:
        return "nouveautes", None
    if any(
        w in lower
        for w in (
            "en promo",
            "en promotion",
            "promotion",
            "promo",
            "soldes",
            "réduction",
            "reduction",
            "offre",
            "takhfidh",
        )
    ):
        return "promo", None
    coll_match = re.search(
        r"(?:collection|collec)\s+([a-z0-9\u00c0-\u024f\-]+(?:\s+[a-z0-9\u00c0-\u024f\-]+){0,4})",
        lower,
    )
    if coll_match:
        slug = re.sub(r"\s+", "-", coll_match.group(1).strip())
        return "collection", slug
    if "collection" in lower:
        return "collection", None
    return None, None


def parse_query(
    text: str,
    *,
    strict_catalog: bool = False,
    history: list[dict[str, str]] | None = None,
) -> ParsedQuery:
    prepared = prepare_user_message(text, history)
    raw = prepared["original"]
    color_en = prepared.get("color_en")
    color_fr = prepared.get("color_fr")
    normalized = prepared.get("normalized") or raw
    derja_used = bool(prepared.get("derja_used"))
    cleaned, max_price = _extract_max_price(normalized)
    sub_cat = _detect_sub_category(cleaned)
    main_cat = _detect_main_category(cleaned, sub_cat)
    if _mentions_children(cleaned):
        main_cat = "enfants_bebes"
    if sub_cat in _AGE_SUB_CATEGORIES:
        sub_cat = None
    product_type = _detect_product_type(cleaned)
    color = color_en
    expanded = expand_query(cleaned)
    if color:
        expanded = f"{expanded} {color}"
        if color_fr:
            expanded = f"{expanded} {color_fr}"

    size = _extract_size(cleaned)
    if size:
        expanded = f"{expanded} taille {size}"

    keywords = [w for w in re.findall(r"\w+", cleaned.lower()) if len(w) > 2]

    showcase, collection_slug = _detect_showcase(cleaned)

    return ParsedQuery(
        original=raw,
        expanded=expanded,
        main_category=main_cat,
        sub_category=sub_cat,
        product_type=product_type,
        max_price=max_price,
        color=color,
        color_fr=color_fr,
        keywords=keywords,
        normalized_from_derja=derja_used,
        strict_catalog=strict_catalog,
        showcase=showcase,
        collection_slug=collection_slug,
    )
