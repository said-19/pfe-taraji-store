from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any


def sigmoid(x: float) -> float:
    x = max(min(x, 20.0), -20.0)
    return 1.0 / (1.0 + math.exp(-x))


def clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def faiss_cosine_score(meta: dict[str, Any]) -> float:
    """Score de référence pour le seuil (cosinus FAISS, normalisé [0, 1])."""
    return clamp01(float(meta.get("_faiss_score", 0)))


def final_relevance_score(
    faiss_score: float,
    rerank_score: float | None = None,
) -> float:
    """Score combiné pour le tri (affichage secondaire). Le seuil utilise FAISS seul."""
    base = clamp01(float(faiss_score))
    if rerank_score is None:
        return base
    rerank_norm = sigmoid(float(rerank_score))
    return clamp01(0.85 * base + 0.15 * rerank_norm)


def threshold_score(meta: dict[str, Any]) -> float:
    """Score utilisé pour filtrer (strictement > MIN_RELEVANCE_SCORE)."""
    return faiss_cosine_score(meta)


@dataclass
class ThresholdResult:
    hits: list[tuple[dict[str, Any], float]]
    used_fallback: bool
    min_score_applied: float


def apply_score_threshold(
    scored_hits: list[tuple[dict[str, Any], float, float | None]],
    *,
    min_score: float = 0.7,
    fallback_if_empty: bool = True,
    top_k: int | None = None,
    strict_greater: bool = True,
) -> ThresholdResult:
    """
    Ne garde que les produits dont le score FAISS est strictement supérieur à min_score
    (par défaut > 0,7, pas >=).
    """
    enriched: list[tuple[dict[str, Any], float]] = []
    for meta, display_score, _rerank in scored_hits:
        meta = dict(meta)
        ts = threshold_score(meta)
        meta["relevance_score"] = ts
        meta["_display_score"] = display_score
        enriched.append((meta, ts))

    enriched.sort(key=lambda x: x[1], reverse=True)

    if strict_greater:
        passed = [(m, s) for m, s in enriched if s > min_score]
    else:
        passed = [(m, s) for m, s in enriched if s >= min_score]

    used_fallback = False
    if not passed and fallback_if_empty and enriched:
        best_meta, best_score = enriched[0]
        best_meta = dict(best_meta)
        best_meta["below_threshold"] = True
        passed = [(best_meta, best_score)]
        used_fallback = True
    else:
        for i, (m, s) in enumerate(passed):
            m = dict(m)
            m.pop("below_threshold", None)
            passed[i] = (m, s)

    if top_k is not None:
        passed = passed[:top_k]

    return ThresholdResult(
        hits=passed,
        used_fallback=used_fallback,
        min_score_applied=min_score,
    )
