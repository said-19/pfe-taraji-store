from __future__ import annotations

from typing import Any

from app.catalog_labels import main_label, sub_label


def _str_list(value: Any) -> list[str]:
    if not value:
        return []
    if isinstance(value, list):
        return [str(x) for x in value if x]
    return [str(value)]


def _size_stock_list(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []
    out: list[dict[str, Any]] = []
    for row in value:
        if isinstance(row, dict) and row.get("size"):
            out.append(
                {
                    "size": str(row.get("size", "")),
                    "stock": int(row.get("stock") or 0),
                }
            )
    return out


def _color_variations_list(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []
    out: list[dict[str, Any]] = []
    for row in value:
        if not isinstance(row, dict):
            continue
        color = str(row.get("color", ""))
        if not color:
            continue
        out.append(
            {
                "color": color,
                "stock": int(row.get("stock") or 0),
                "sizeStock": _size_stock_list(row.get("sizeStock")),
            }
        )
    return out


def normalize_product(doc: dict[str, Any]) -> dict[str, Any]:
    """Normalise un document MongoDB `products` pour l'index IA."""
    oid = doc.get("_id")
    return {
        "id": str(oid) if oid else doc.get("sku", ""),
        "sku": doc.get("sku", ""),
        "title": doc.get("title", ""),
        "slug": doc.get("slug", ""),
        "pathSlug": doc.get("pathSlug", ""),
        "description": doc.get("description", "") or "",
        "longDescription": doc.get("longDescription", "") or "",
        "price": float(doc.get("price") or 0),
        "currency": doc.get("currency", "TND"),
        "mainCategory": doc.get("mainCategory", ""),
        "subCategory": doc.get("subCategory", ""),
        "sizes": _str_list(doc.get("sizes")),
        "colors": _str_list(doc.get("colors")),
        "tags": _str_list(doc.get("tags")),
        "brand": doc.get("brand", "TARAJI STORE"),
        "stock": int(doc.get("stock") or 0),
        "imageUrl": doc.get("imageUrl", ""),
        "imageGalleryUrls": _str_list(doc.get("imageGalleryUrls")),
        "flocageImageUrl": doc.get("flocageImageUrl", "") or "",
        "compositionCare": _str_list(doc.get("compositionCare")),
        "sizeFitLabel": doc.get("sizeFitLabel", "") or "",
        "sizeFitText": doc.get("sizeFitText", "") or "",
        "sizeStock": _size_stock_list(doc.get("sizeStock")),
        "colorVariations": _color_variations_list(doc.get("colorVariations")),
        "players": _str_list(doc.get("players")),
        "reference": doc.get("reference", "") or "",
        "isFeatured": bool(doc.get("isFeatured")),
        "isNew": bool(doc.get("isNew")),
        "visible": doc.get("visible", True) is not False,
        "viewCount": int(doc.get("viewCount") or 0),
        "soldCount": int(doc.get("soldCount") or 0),
    }


def _format_size_stock(size_stock: list[dict[str, Any]]) -> str:
    if not size_stock:
        return ""
    parts = [f"{r['size']}:{r['stock']}" for r in size_stock if r.get("size")]
    return ", ".join(parts)


def _format_color_variations(variations: list[dict[str, Any]]) -> str:
    if not variations:
        return ""
    parts: list[str] = []
    for v in variations:
        sizes = _format_size_stock(v.get("sizeStock", []))
        parts.append(f"{v.get('color')} (stock {v.get('stock', 0)}{', tailles ' + sizes if sizes else ''})")
    return " | ".join(parts)


def product_to_embedding_text(p: dict[str, Any]) -> str:
    """Document structuré pour embedding et entraînement."""
    main_cat = p.get("mainCategory", "")
    sub_cat = p.get("subCategory", "")
    main_fr = main_label(main_cat)
    sub_fr = sub_label(sub_cat)
    tags = ", ".join(p.get("tags") or [])
    sizes = ", ".join(p.get("sizes") or [])
    colors = ", ".join(p.get("colors") or [])
    desc = (p.get("longDescription") or p.get("description") or "")[:1200]
    composition = " | ".join((p.get("compositionCare") or [])[:4])
    size_stock_txt = _format_size_stock(p.get("sizeStock") or [])
    color_var_txt = _format_color_variations(p.get("colorVariations") or [])
    players = ", ".join((p.get("players") or [])[:8])
    flags: list[str] = []
    if p.get("isNew"):
        flags.append("nouveauté")
    if p.get("isFeatured"):
        flags.append("coup de coeur")

    sections = [
        f"TITRE: {p.get('title', '')}",
        f"SKU: {p.get('sku', '')}",
        f"PRIX: {p.get('price')} {p.get('currency', 'TND')}",
        f"CATÉGORIE: {main_fr} / {sub_fr}",
        f"CATÉGORIE_TECHNIQUE: {main_cat} / {sub_cat}",
        f"MARQUE: {p.get('brand', 'TARAJI STORE')}",
        f"COULEURS: {colors or 'non spécifié'}",
        f"TAILLES: {sizes or 'non spécifié'}",
        f"TAGS: {tags or 'aucun'}",
        f"STOCK_TOTAL: {p.get('stock', 0)}",
    ]
    if size_stock_txt:
        sections.append(f"STOCK_PAR_TAILLE: {size_stock_txt}")
    if color_var_txt:
        sections.append(f"VARIATIONS_COULEUR: {color_var_txt}")
    if flags:
        sections.append(f"BADGES: {', '.join(flags)}")
    if p.get("sizeFitLabel") or p.get("sizeFitText"):
        sections.append(
            f"COUPE: {p.get('sizeFitLabel', '')} — {(p.get('sizeFitText') or '')[:300]}"
        )
    if players:
        sections.append(f"FLOCAGE_JOUEURS: {players}")
    if p.get("reference"):
        sections.append(f"RÉFÉRENCE: {p.get('reference')}")
    if composition:
        sections.append(f"COMPOSITION_ENTRETIEN: {composition}")
    if desc:
        sections.append(f"DESCRIPTION: {desc}")

    return "\n".join(sections)


def product_card(p: dict[str, Any], score: float | None = None, below_threshold: bool = False) -> dict[str, Any]:
    """Payload léger renvoyé au frontend / chat."""
    card: dict[str, Any] = {
        "sku": p.get("sku"),
        "title": p.get("title"),
        "pathSlug": p.get("pathSlug"),
        "price": p.get("price"),
        "currency": p.get("currency", "TND"),
        "mainCategory": p.get("mainCategory"),
        "subCategory": p.get("subCategory"),
        "imageUrl": p.get("imageUrl"),
        "tags": p.get("tags", []),
        "colors": p.get("colors", []),
        "sizes": p.get("sizes", []),
        "isNew": p.get("isNew", False),
        "isFeatured": p.get("isFeatured", False),
        "stock": p.get("stock", 0),
    }
    if score is not None:
        card["score"] = round(score, 4)
    if below_threshold:
        card["below_threshold"] = True
    return card
