from __future__ import annotations

from typing import Any

from app.config import Config
from app.models.product import product_card
from app.services.indexer import ProductIndexer
from app.services.retrieval import RetrievalService


class SemanticSearchService:
    def __init__(self, indexer: ProductIndexer, config: type[Config] = Config) -> None:
        self._retrieval = RetrievalService(indexer, config)
        self._config = config

    def search(
        self,
        query: str,
        *,
        limit: int | None = None,
        main_category: str | None = None,
        sub_category: str | None = None,
        max_price: float | None = None,
    ) -> dict[str, Any]:
        limit = limit or self._config.SEARCH_TOP_K
        hits, parsed, threshold = self._retrieval.retrieve(
            query,
            top_k=limit * 2,
            main_category=main_category,
            max_price=max_price,
        )

        results: list[dict[str, Any]] = []
        for meta, score in hits:
            if sub_category and meta.get("subCategory") != sub_category:
                continue
            card = product_card(
                meta,
                score=score,
                below_threshold=bool(meta.get("below_threshold")),
            )
            card["relevance_score"] = round(score, 4)
            results.append(card)
            if len(results) >= limit:
                break

        return {
            "query": query,
            "results": results,
            "count": len(results),
            "semantic": True,
            "hybrid": True,
            "query_expanded": parsed.expanded,
            "detected_category": parsed.main_category,
            "detected_color": parsed.color,
            "min_score_applied": threshold.min_score_applied,
            "used_fallback": threshold.used_fallback,
        }
