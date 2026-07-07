from __future__ import annotations

import re
from typing import Any

from app.config import Config
from app.models.product import product_card
from app.services.derja_normalizer import (
    detect_catalog_color,
    prepare_user_message,
    product_matches_color,
    translate_derja_message_colors_to_en,
)
from app.services.indexer import ProductIndexer
from app.services.mongo_store import MongoStore
from app.services.reply_formatter import build_product_reply, merge_chat_reply


def search_products_by_derja_color(
    message: str,
    *,
    history: list[dict[str, str]] | None = None,
    top_k: int = 5,
    config: type[Config] = Config,
    indexer: ProductIndexer | None = None,
) -> dict[str, Any] | None:
    """
    Parcourt derja.json (couleurs derja → EN), interroge MongoDB `products.colors`,
    retourne les fiches produit ou None si aucune couleur derja détectée.
    """
    prepared = prepare_user_message(message, history)
    detected = detect_catalog_color(message, history)
    color_en = prepared.get("color_en") or detected.get("color_en")
    if not color_en:
        return None

    color_fr = prepared.get("color_fr") or detected.get("color_fr")
    derja_hit = prepared.get("derja_color_token") or detected.get("derja_color_token")
    translated_en = prepared.get("translated_en") or translate_derja_message_colors_to_en(
        prepared.get("combined_raw") or message
    )

    store = MongoStore(config)
    products: list[dict[str, Any]] = []
    try:
        products = store.find_products_matching_color(color_en)
    except Exception:
        products = []

    if not products and indexer is not None:
        if not indexer.vector_store.is_ready:
            indexer.build_index(force=False)
        products = [
            dict(meta)
            for meta in indexer.vector_store.metadata
            if product_matches_color(meta, color_en)
        ]

    if not products:
        return {
            "reply": merge_chat_reply(
                "",
                [],
                message,
                color_fr=color_fr,
                main_category=None,
                sub_category=None,
            ),
            "intro": "",
            "intent": "product_search",
            "mode": "color_catalog",
            "products": [],
            "sources": [],
            "ollama_available": False,
            "detected_color": color_en,
            "detected_color_fr": color_fr,
            "color_translated_en": color_en,
            "derja_color_token": derja_hit,
            "color_detection_source": detected.get("source"),
            "query_translated_en": translated_en,
            "query_normalized": prepared.get("normalized"),
            "derja_normalized": bool(prepared.get("derja_used")),
            "min_score_applied": 0.0,
            "used_fallback": False,
        }

    ranked = _rank_products(products, prepared, top_k)
    hits = [(meta, score) for meta, score in ranked]

    return {
        "reply": build_product_reply(
            count=len(hits),
            color_fr=color_fr,
            mode="color_catalog",
        ),
        "intro": "",
        "intent": "product_search",
        "mode": "color_catalog",
        "products": [
            product_card(meta, score=score) for meta, score in hits
        ],
        "sources": [
            {
                "sku": meta.get("sku"),
                "score": round(score, 4),
                "title": meta.get("title"),
                "below_threshold": False,
            }
            for meta, score in hits
        ],
        "ollama_available": False,
        "detected_color": color_en,
        "detected_color_fr": color_fr,
        "color_translated_en": color_en,
        "derja_color_token": derja_hit,
        "color_detection_source": detected.get("source"),
        "query_translated_en": translated_en,
        "query_normalized": prepared.get("normalized"),
        "derja_normalized": bool(prepared.get("derja_used")),
        "query_expanded": translated_en,
        "min_score_applied": 0.0,
        "used_fallback": False,
    }


def _rank_products(
    products: list[dict[str, Any]],
    prepared: dict[str, Any],
    top_k: int,
) -> list[tuple[dict[str, Any], float]]:
    color_en = prepared.get("color_en")
    search_blob = (
        (prepared.get("translated_en") or "")
        + " "
        + (prepared.get("normalized") or "")
        + " "
        + (prepared.get("original") or "")
    ).lower()
    keywords = [
        w
        for w in re.findall(r"\w+", search_blob)
        if len(w) > 2 and w not in {"the", "and", "des", "les", "pour", "avec"}
    ]

    ranked: list[tuple[dict[str, Any], float]] = []
    for meta in products:
        if color_en and not product_matches_color(meta, color_en):
            continue
        blob = (
            (meta.get("title") or "")
            + " "
            + (meta.get("embedding_text") or "")
            + " "
            + " ".join(meta.get("tags") or [])
            + " "
            + (meta.get("subCategory") or "")
        ).lower()
        score = 0.35
        if keywords:
            score += min(sum(1 for kw in keywords if kw in blob) * 0.1, 0.45)
        if meta.get("isFeatured"):
            score += 0.04
        ranked.append((meta, score))

    ranked.sort(key=lambda x: x[1], reverse=True)
    if not ranked:
        return []
    return ranked[:top_k]
