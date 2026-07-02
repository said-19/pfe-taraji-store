from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from app.catalog_labels import CATEGORY_KEYWORDS, main_label, sub_label
from app.models.product import normalize_product, product_to_embedding_text
from app.services.derja_normalizer import load_training_queries, normalize_derja_to_fr
from app.services.mongo_client import ProductRepository


def _load_from_json(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    raw = json.loads(path.read_text(encoding="utf-8"))
    items = raw.get("items", raw) if isinstance(raw, dict) else raw
    out: list[dict[str, Any]] = []
    for item in items:
        doc = {
            "sku": item.get("sku"),
            "title": item.get("title"),
            "pathSlug": item.get("pathSlug"),
            "slug": item.get("slug"),
            "description": item.get("description", ""),
            "longDescription": item.get("longDescription", ""),
            "price": item.get("price"),
            "currency": item.get("currency", "TND"),
            "mainCategory": item.get("mainCategory"),
            "subCategory": item.get("subCategory"),
            "sizes": item.get("sizes", []),
            "colors": item.get("colors", []),
            "tags": item.get("tags", []),
            "brand": item.get("brand", "TARAJI STORE"),
            "stock": item.get("stock", 1),
            "visible": True,
            "isNew": item.get("isNew", False),
            "isFeatured": item.get("isFeatured", False),
            "compositionCare": item.get("compositionCare", []),
            "sizeFitLabel": item.get("sizeFitLabel", ""),
            "sizeFitText": item.get("sizeFitText", ""),
            "sizeStock": item.get("sizeStock", []),
            "colorVariations": item.get("colorVariations", []),
            "players": item.get("player", item.get("players", [])),
            "reference": item.get("reference", ""),
            "imageUrl": item.get("imageUrl", ""),
            "imageGalleryUrls": item.get("imageGalleryUrls", []),
        }
        out.append(normalize_product(doc))
    return [p for p in out if p.get("sku") and p.get("title")]


def load_catalog_products() -> list[dict[str, Any]]:
    try:
        products = ProductRepository().fetch_indexable_products()
        if products:
            return products
    except Exception:
        pass
    json_path = Path(__file__).resolve().parents[3] / "backend" / "data" / "products.json"
    return _load_from_json(json_path)


def _dedupe_queries(queries: list[str]) -> list[str]:
    seen: set[str] = set()
    unique: list[str] = []
    for q in queries:
        qn = re.sub(r"\s+", " ", q.strip().lower())
        if qn and qn not in seen and len(qn) > 3:
            seen.add(qn)
            unique.append(q.strip())
    return unique


def _queries_for_product(p: dict[str, Any]) -> list[str]:
    title = p.get("title", "")
    main_fr = main_label(p.get("mainCategory", ""))
    sub_fr = sub_label(p.get("subCategory", ""))
    main_key = p.get("mainCategory", "")
    sub_key = p.get("subCategory", "")
    price = float(p.get("price") or 0)
    currency = p.get("currency", "TND")
    tags = p.get("tags") or []
    colors = p.get("colors") or []
    sizes = p.get("sizes") or []

    queries: list[str] = [
        title,
        f"Je cherche {title}",
        f"{main_fr}",
        f"{sub_fr}",
        f"{main_fr} {sub_fr}",
        f"rayon {main_fr} {sub_fr}",
        f"catégorie {main_key} {sub_key}",
        f"taraji store {title}",
        f"est supporter {main_fr}",
        f"produit {main_fr}",
    ]

    if price > 0:
        queries.extend(
            [
                f"article à {int(price)} {currency}",
                f"prix {int(price)} dinars",
                f"budget {int(price)} TND",
                f"moins de {int(price + 10)} TND",
                f"produit pas cher {int(price)} dinars",
            ]
        )

    for color in colors:
        c = str(color).strip()
        if c:
            queries.extend(
                [
                    f"couleur {c}",
                    f"maillot {c}",
                    f"produit {c}",
                    f"article en {c}",
                ]
            )

    for size in sizes:
        s = str(size).strip()
        if s:
            queries.extend(
                [
                    f"taille {s}",
                    f"disponible en taille {s}",
                    f"produit taille {s}",
                ]
            )

    for tag in tags:
        t = str(tag).replace("-", " ").strip()
        if t:
            queries.extend([t, f"tag {t}", f"produit {t}"])

    for v in p.get("colorVariations") or []:
        c = v.get("color")
        if c:
            queries.append(f"variation couleur {c}")

    title_lower = title.lower()
    if "enfant" in title_lower or "enfant" in main_fr.lower():
        queries.extend(
            ["maillot enfant est", "cadeau enfant supporter", "tenue junior taraji"]
        )
    if "maillot" in title_lower:
        queries.extend(["maillot espoir", "jersey est", "tenue de match"])
    if p.get("isNew"):
        queries.append("nouveauté taraji store")
    if p.get("stock", 0) > 0:
        queries.append("produit en stock taraji")
    if "echarpe" in title_lower or "écharpe" in title_lower:
        queries.append("écharpe supporter hiver")

    for kw, cat in CATEGORY_KEYWORDS.items():
        if cat == main_key:
            queries.append(f"je veux un {kw} est")

    return _dedupe_queries(queries)


def build_training_pairs(products: list[dict[str, Any]]) -> list[tuple[str, str]]:
    """Paires (requête client, document produit complet) pour fine-tuning."""
    pairs: list[tuple[str, str]] = []
    for p in products:
        doc = product_to_embedding_text(p)
        for q in _queries_for_product(p):
            pairs.append((q, doc))
            nq, _ = normalize_derja_to_fr(q)
            if nq != q:
                pairs.append((nq, doc))

    for derja_q in load_training_queries():
        normalized, _ = normalize_derja_to_fr(derja_q)
        best_doc = _best_doc_for_derja_query(normalized, products)
        if best_doc:
            pairs.append((derja_q, best_doc))
            if normalized != derja_q:
                pairs.append((normalized, best_doc))
    return pairs


def _best_doc_for_derja_query(
    query: str, products: list[dict[str, Any]]
) -> str | None:
    """Associe une requête derja au produit le plus probable (heuristique catalogue)."""
    from app.services.query_processor import parse_query

    parsed = parse_query(query, strict_catalog=True)
    lower = query.lower()
    for p in products:
        if parsed.sub_category and p.get("subCategory") != parsed.sub_category:
            aliases = {
                "maillots_domicile": {"tenues_domiciles"},
                "maillots_exterieur": {"tenues_exterieures"},
            }
            allowed = aliases.get(parsed.sub_category, {parsed.sub_category})
            if p.get("subCategory") not in allowed:
                continue
        if parsed.main_category and p.get("mainCategory") != parsed.main_category:
            continue
        title = (p.get("title") or "").lower()
        if parsed.product_type:
            from app.catalog_labels import PRODUCT_TYPE_TERMS

            terms = PRODUCT_TYPE_TERMS.get(parsed.product_type, [])
            if not any(t in title for t in terms):
                continue
        return product_to_embedding_text(p)
    for p in products:
        if parsed.main_category and p.get("mainCategory") == parsed.main_category:
            return product_to_embedding_text(p)
    return product_to_embedding_text(products[0]) if products else None
