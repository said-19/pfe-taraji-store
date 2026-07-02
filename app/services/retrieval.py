from __future__ import annotations

from typing import Any

from app.config import Config
from app.services.bm25_index import Bm25Index
from app.services.mongo_store import MongoStore
from app.services.derja_normalizer import product_matches_color
from app.services.embedder import Embedder
from app.services.indexer import ProductIndexer
from app.services.query_processor import ParsedQuery, parse_query
from app.services.reranker import Reranker
from app.services.score_utils import ThresholdResult, apply_score_threshold, final_relevance_score
from app.services.vector_index import VectorStore


class RetrievalService:
    """Recherche hybride : FAISS + BM25 + rerank + seuil FAISS > 0.7."""

    def __init__(self, indexer: ProductIndexer, config: type[Config] = Config) -> None:
        self._indexer = indexer
        self._config = config
        self._embedder = Embedder(config)
        self._reranker = Reranker(config)

    @property
    def vector_store(self) -> VectorStore:
        return self._indexer.vector_store

    @property
    def bm25(self) -> Bm25Index:
        return self._indexer.bm25_index

    def retrieve(
        self,
        query: str,
        *,
        top_k: int | None = None,
        main_category: str | None = None,
        sub_category: str | None = None,
        max_price: float | None = None,
        min_price: float | None = None,
        strict_catalog: bool | None = None,
        fallback_if_empty: bool | None = None,
        relax_filters: bool = False,
        history: list[dict[str, str]] | None = None,
    ) -> tuple[list[tuple[dict[str, Any], float]], ParsedQuery, ThresholdResult]:
        k = top_k or self._config.CHAT_TOP_K
        strict = (
            strict_catalog
            if strict_catalog is not None
            else self._config.CHAT_STRICT_CATALOG
        )
        parsed = parse_query(query, strict_catalog=strict and not relax_filters, history=history)
        if relax_filters:
            main_category = None
            sub_category = None
            product_type = None
            use_fallback = True
            filter_strict = False
        else:
            if main_category is None:
                main_category = parsed.main_category
            if sub_category is None:
                sub_category = parsed.sub_category
            product_type = parsed.product_type
            use_fallback = (
                fallback_if_empty
                if fallback_if_empty is not None
                else not parsed.strict_catalog
            )
            filter_strict = parsed.strict_catalog

        if max_price is None:
            max_price = parsed.max_price

        if not self.vector_store.is_ready:
            self._indexer.build_index(force=False)

        if parsed.color:
            color_pool = self._products_for_color(parsed.color)
            if not color_pool:
                return (
                    [],
                    parsed,
                    ThresholdResult(
                        hits=[],
                        used_fallback=False,
                        min_score_applied=self._config.MIN_RELEVANCE_SCORE,
                    ),
                )
            ranked = self._rank_color_pool(color_pool, parsed, self._config.RETRIEVAL_CANDIDATES)
            ranked = self._apply_filters(
                ranked,
                None,
                None,
                None,
                max_price,
                min_price,
                parsed.color,
                strict=False,
            )
            if not ranked:
                return (
                    [],
                    parsed,
                    ThresholdResult(
                        hits=[],
                        used_fallback=False,
                        min_score_applied=0.0,
                    ),
                )
            return ranked[:k], parsed, ThresholdResult(
                hits=ranked[:k],
                used_fallback=False,
                min_score_applied=0.0,
            )

        candidates_n = self._config.RETRIEVAL_CANDIDATES
        q_vec = self._embedder.encode_query(parsed.expanded)
        faiss_hits = self.vector_store.search(q_vec, top_k=candidates_n)
        bm25_hits = self.bm25.search(parsed.expanded, top_k=candidates_n)

        merged = self._merge_hybrid(faiss_hits, bm25_hits)
        merged = self._apply_filters(
            merged,
            main_category,
            sub_category,
            product_type,
            max_price,
            min_price,
            parsed.color,
            strict=filter_strict,
        )
        merged = self._keyword_boost(parsed, merged)
        merged = self._metadata_boost(merged, parsed)

        reranked = self._reranker.rerank_with_scores(
            parsed.original,
            merged,
            top_k=candidates_n,
        )

        scored: list[tuple[dict[str, Any], float, float | None]] = []
        for meta, rerank_score in reranked:
            faiss_score = float(meta.get("_faiss_score", 0))
            final = final_relevance_score(faiss_score, rerank_score)
            scored.append((meta, final, rerank_score))

        min_score = self._config.MIN_RELEVANCE_SCORE
        threshold = apply_score_threshold(
            scored,
            min_score=min_score,
            fallback_if_empty=use_fallback and self._config.SCORE_FALLBACK_IF_EMPTY,
            top_k=k,
        )
        if parsed.strict_catalog and not threshold.hits:
            threshold = ThresholdResult(
                hits=[],
                used_fallback=False,
                min_score_applied=threshold.min_score_applied,
            )
        return threshold.hits, parsed, threshold

    def _rank_color_pool(
        self,
        color_pool: list[dict[str, Any]],
        parsed: ParsedQuery,
        candidates_n: int,
    ) -> list[tuple[dict[str, Any], float]]:
        """Classe uniquement les produits MongoDB de la bonne couleur (`colors`)."""
        pool_skus = frozenset(
            str(m.get("sku") or "").strip() for m in color_pool if m.get("sku")
        )
        bm25_by_sku: dict[str, float] = {}
        if self.bm25.size:
            for meta, score in self.bm25.search(parsed.expanded, top_k=self.bm25.size):
                sku = str(meta.get("sku") or "").strip()
                if sku in pool_skus:
                    bm25_by_sku[sku] = max(bm25_by_sku.get(sku, 0.0), float(score))

        ranked: list[tuple[dict[str, Any], float]] = []
        for meta in color_pool:
            sku = str(meta.get("sku") or "").strip()
            blob = (
                (meta.get("title") or "")
                + " "
                + (meta.get("embedding_text") or "")
                + " "
                + " ".join(meta.get("tags") or [])
            ).lower()
            score = bm25_by_sku.get(sku, 0.0)
            if parsed.keywords:
                score += min(
                    sum(1 for kw in parsed.keywords if kw in blob) * 0.08,
                    0.32,
                )
            if parsed.main_category and meta.get("mainCategory") == parsed.main_category:
                score += 0.05
            if parsed.sub_category and RetrievalService._sub_category_matches(
                meta, parsed.sub_category
            ):
                score += 0.05
            if meta.get("isFeatured"):
                score += 0.02
            ranked.append((dict(meta), score))

        ranked.sort(key=lambda x: x[1], reverse=True)
        if not ranked or max(s for _, s in ranked) <= 0:
            return [(dict(m), 0.5) for m in color_pool[:candidates_n]]
        return ranked

    def _products_for_color(self, color_en: str) -> list[dict[str, Any]]:
        """Produits MongoDB + index FAISS ayant la couleur demandée (`colors`)."""
        by_sku: dict[str, dict[str, Any]] = {}
        for meta in self.vector_store.metadata:
            if product_matches_color(meta, color_en):
                sku = str(meta.get("sku") or "").strip()
                if sku:
                    by_sku[sku] = dict(meta)
        try:
            for product in MongoStore(self._config).find_products_matching_color(color_en):
                sku = str(product.get("sku") or "").strip()
                if not sku:
                    continue
                if sku in by_sku:
                    by_sku[sku] = {**product, **by_sku[sku]}
                else:
                    by_sku[sku] = dict(product)
        except Exception:
            pass
        return list(by_sku.values())

    def _skus_for_color(self, color_en: str) -> frozenset[str]:
        return frozenset(
            str(m.get("sku") or "").strip()
            for m in self._products_for_color(color_en)
            if m.get("sku")
        )

    def _merge_hybrid(
        self,
        faiss_hits: list[tuple[dict[str, Any], float]],
        bm25_hits: list[tuple[dict[str, Any], float]],
    ) -> list[tuple[dict[str, Any], float]]:
        by_sku: dict[str, tuple[dict[str, Any], float]] = {}
        max_bm25 = max((s for _, s in bm25_hits), default=1.0) or 1.0

        for meta, faiss_score in faiss_hits:
            sku = meta.get("sku", "")
            m = dict(meta)
            m["_faiss_score"] = float(faiss_score)
            by_sku[sku] = (m, float(faiss_score))

        for meta, score in bm25_hits:
            sku = meta.get("sku", "")
            norm = (score / max_bm25) if max_bm25 else 0
            if sku in by_sku:
                prev_meta, faiss_s = by_sku[sku]
                by_sku[sku] = (prev_meta, max(faiss_s, 0.35 * norm))
            else:
                m = dict(meta)
                m["_faiss_score"] = 0.0
                by_sku[sku] = (m, 0.35 * norm)

        return sorted(by_sku.values(), key=lambda x: x[1], reverse=True)

    @staticmethod
    def _product_type_matches(meta: dict[str, Any], product_type: str | None) -> bool:
        if not product_type:
            return True
        if product_type == "cadeau":
            return True
        from app.catalog_labels import PRODUCT_TYPE_TERMS

        terms = PRODUCT_TYPE_TERMS.get(product_type, [product_type])
        blob = " ".join(
            [
                meta.get("title") or "",
                meta.get("subCategory") or "",
                meta.get("mainCategory") or "",
                " ".join(meta.get("tags") or []),
                meta.get("embedding_text") or "",
            ]
        ).lower()
        return any(t in blob for t in terms)

    @staticmethod
    def _sub_category_matches(meta: dict[str, Any], sub_category: str | None) -> bool:
        if not sub_category:
            return True
        if sub_category in ("enfant", "bebe"):
            return meta.get("mainCategory") == "enfants_bebes"
        sub = meta.get("subCategory") or ""
        if sub == sub_category:
            return True
        aliases = {
            "maillots_domicile": {"tenues_domiciles", "maillots_domicile"},
            "maillots_exterieur": {"tenues_exterieures", "maillots_exterieur"},
        }
        allowed = aliases.get(sub_category, {sub_category})
        return sub in allowed

    @staticmethod
    def _apply_filters(
        hits: list[tuple[dict[str, Any], float]],
        main_category: str | None,
        sub_category: str | None,
        product_type: str | None,
        max_price: float | None,
        min_price: float | None,
        color: str | None = None,
        *,
        strict: bool = False,
    ) -> list[tuple[dict[str, Any], float]]:
        out: list[tuple[dict[str, Any], float]] = []
        for meta, score in hits:
            if main_category and meta.get("mainCategory") != main_category:
                continue
            if not RetrievalService._sub_category_matches(meta, sub_category):
                continue
            if not RetrievalService._product_type_matches(meta, product_type):
                continue
            if color and not product_matches_color(meta, color):
                continue
            price = float(meta.get("price") or 0)
            if max_price is not None and price > max_price:
                continue
            if min_price is not None and price < min_price:
                continue
            out.append((meta, score))
        return out

    @staticmethod
    def _keyword_boost(
        parsed: ParsedQuery,
        hits: list[tuple[dict[str, Any], float]],
    ) -> list[tuple[dict[str, Any], float]]:
        if not parsed.keywords:
            return hits
        boosted: list[tuple[dict[str, Any], float]] = []
        for meta, score in hits:
            blob = (
                (meta.get("title") or "")
                + " "
                + (meta.get("embedding_text") or "")
            ).lower()
            matches = sum(1 for kw in parsed.keywords if kw in blob)
            meta = dict(meta)
            boosted.append((meta, score + min(matches * 0.04, 0.12)))
        return sorted(boosted, key=lambda x: x[1], reverse=True)

    @staticmethod
    def _metadata_boost(
        hits: list[tuple[dict[str, Any], float]],
        parsed: ParsedQuery,
    ) -> list[tuple[dict[str, Any], float]]:
        boosted: list[tuple[dict[str, Any], float]] = []
        for meta, score in hits:
            bonus = 0.0
            if meta.get("isFeatured"):
                bonus += 0.04
            if meta.get("isNew") and any(
                w in parsed.original.lower() for w in ("nouveau", "new", "nouveauté")
            ):
                bonus += 0.08
            if parsed.main_category and meta.get("mainCategory") == parsed.main_category:
                bonus += 0.03
            if parsed.color and product_matches_color(meta, parsed.color):
                bonus += 0.06
            boosted.append((meta, score + bonus))
        return sorted(boosted, key=lambda x: x[1], reverse=True)
