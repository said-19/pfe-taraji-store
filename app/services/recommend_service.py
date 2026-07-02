from __future__ import annotations

from typing import Any

import numpy as np

from app.config import Config
from app.models.product import product_card
from app.services.indexer import ProductIndexer
from app.services.mongo_store import MongoStore
from app.services.retrieval import RetrievalService


class RecommendService:
    def __init__(self, indexer: ProductIndexer, config: type[Config] = Config) -> None:
        self._indexer = indexer
        self._config = config
        self._retrieval = RetrievalService(indexer, config)
        self._store = MongoStore(config)

    def recommend(
        self,
        *,
        sku: str | None = None,
        query: str | None = None,
        main_category: str | None = None,
        max_price: float | None = None,
        min_price: float | None = None,
        tags: list[str] | None = None,
        limit: int | None = None,
        exclude_sku: str | None = None,
    ) -> dict[str, Any]:
        limit = limit or self._config.RECOMMEND_TOP_K

        anchor: dict[str, Any] | None = None
        if sku:
            anchor = self._store.find_product_by_sku(sku)
            if anchor:
                query_text = (
                    f"produits similaires à {anchor.get('title')} "
                    f"{anchor.get('mainCategory')} {anchor.get('subCategory')}"
                )
            else:
                query_text = sku
        elif query:
            query_text = query
        else:
            query_text = "meilleures ventes taraji store supporter"

        cat_filter = main_category or (anchor.get("mainCategory") if anchor else None)
        candidates, _, threshold = self._retrieval.retrieve(
            query_text,
            top_k=self._config.RETRIEVAL_CANDIDATES,
            main_category=cat_filter,
            max_price=max_price,
            min_price=min_price,
        )

        scored: list[tuple[dict[str, Any], float, str]] = []
        tag_set = {t.lower() for t in (tags or [])}

        for meta, sem_score in candidates:
            if exclude_sku and meta.get("sku") == exclude_sku:
                continue
            if sku and meta.get("sku") == sku:
                continue
            if main_category and meta.get("mainCategory") != main_category:
                continue
            price = float(meta.get("price") or 0)
            if max_price is not None and price > max_price:
                continue
            if min_price is not None and price < min_price:
                continue

            tag_score = self._tag_overlap(tag_set, meta.get("tags") or [])
            pop_score = self._popularity_score(meta)
            cat_bonus = (
                0.08 if anchor and meta.get("mainCategory") == anchor.get("mainCategory") else 0.0
            )
            final = 0.55 * sem_score + 0.20 * tag_score + 0.15 * pop_score + cat_bonus

            reason_parts = []
            if sem_score > self._config.MIN_RELEVANCE_SCORE:
                reason_parts.append("très proche sémantiquement")
            if tag_score > 0.3:
                reason_parts.append("tags similaires")
            if meta.get("isFeatured"):
                reason_parts.append("coup de cœur boutique")
            if meta.get("isNew"):
                reason_parts.append("nouveauté")
            if anchor and meta.get("mainCategory") == anchor.get("mainCategory"):
                reason_parts.append("même univers produit")
            if meta.get("below_threshold"):
                reason_parts.append("suggestion (score sous seuil)")

            reason = ", ".join(reason_parts) or "pertinent pour votre recherche"
            scored.append((meta, final, reason))

        scored.sort(key=lambda x: x[1], reverse=True)
        top = scored[:limit]

        items = []
        for meta, score, reason in top:
            rel = float(meta.get("relevance_score", score))
            card = product_card(
                meta,
                score=rel,
                below_threshold=bool(meta.get("below_threshold")),
            )
            card["score"] = round(rel, 4)
            card["reason"] = reason
            items.append(card)

        strategy = "hybrid_semantic_popularity"
        if sku:
            strategy = "similar_products_cross_sell"

        return {
            "items": items,
            "strategy": strategy,
            "anchor_sku": sku,
            "count": len(items),
            "min_score_applied": threshold.min_score_applied,
            "used_fallback": threshold.used_fallback,
        }

    @staticmethod
    def _tag_overlap(requested: set[str], product_tags: list[str]) -> float:
        if not requested:
            return 0.0
        pt = {t.lower() for t in product_tags}
        if not pt:
            return 0.0
        return len(requested & pt) / len(requested)

    @staticmethod
    def _popularity_score(meta: dict[str, Any]) -> float:
        views = float(meta.get("viewCount") or 0)
        sold = float(meta.get("soldCount") or 0)
        featured = 1.0 if meta.get("isFeatured") else 0.0
        raw = np.log1p(views) * 0.02 + np.log1p(sold) * 0.05 + featured * 0.3
        return float(min(raw, 1.0))
