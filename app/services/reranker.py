from __future__ import annotations

import logging
from functools import lru_cache
from typing import Any

from app.config import Config

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def _get_cross_encoder(model_name: str):
    from sentence_transformers import CrossEncoder

    logger.info("Chargement reranker: %s", model_name)
    return CrossEncoder(model_name, max_length=512)


class Reranker:
    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        self._enabled = config.USE_RERANKER
        self._model = None
        if self._enabled:
            try:
                self._model = _get_cross_encoder(config.RERANKER_MODEL)
            except Exception as exc:
                logger.warning("Reranker désactivé: %s", exc)
                self._enabled = False

    def rerank(
        self,
        query: str,
        candidates: list[tuple[dict[str, Any], float]],
        top_k: int,
    ) -> list[tuple[dict[str, Any], float]]:
        return [(m, s) for m, s, _ in self.rerank_with_scores(query, candidates, top_k)]

    def rerank_with_scores(
        self,
        query: str,
        candidates: list[tuple[dict[str, Any], float]],
        top_k: int,
    ) -> list[tuple[dict[str, Any], float | None]]:
        """Retourne (meta, rerank_logit ou None)."""
        if not candidates:
            return []
        if not self._enabled or self._model is None:
            return [(meta, None) for meta, _ in candidates[:top_k]]

        pairs = [
            (query, c[0].get("embedding_text") or c[0].get("title", ""))
            for c in candidates
        ]
        scores = self._model.predict(pairs)
        ranked = sorted(
            zip(candidates, scores, strict=False),
            key=lambda x: float(x[1]),
            reverse=True,
        )
        return [(meta, float(rerank_score)) for (meta, _), rerank_score in ranked[:top_k]]
