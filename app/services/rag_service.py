from __future__ import annotations

from typing import Any

from app.config import Config
from app.models.product import product_card
from app.services.indexer import ProductIndexer
from app.services.llm_ollama import OllamaLLM
from app.services.derja_normalizer import product_matches_color
from app.services.reply_formatter import merge_chat_reply
from app.services.retrieval import RetrievalService
from app.services.query_processor import parse_query


def format_product_context(hits: list[tuple[dict[str, Any], float]]) -> str:
    lines: list[str] = []
    for meta, score in hits:
        colors = ", ".join(meta.get("colors") or [])
        lines.append(
            f"- [{meta.get('sku')}] {meta.get('title')} | "
            f"{meta.get('price')} {meta.get('currency', 'TND')} | "
            f"{meta.get('mainCategory')}/{meta.get('subCategory')} | "
            f"couleurs: {colors or '—'} | tags: {', '.join(meta.get('tags') or [])} | "
            f"lien: /p/{meta.get('pathSlug')} | score={score:.3f}"
        )
    return "\n".join(lines)


class RagChatService:
    def __init__(self, indexer: ProductIndexer, config: type[Config] = Config) -> None:
        self._indexer = indexer
        self._config = config
        self._retrieval = RetrievalService(indexer, config)
        self._llm = OllamaLLM(config)

    def chat(
        self,
        message: str,
        history: list[dict[str, str]] | None = None,
        top_k: int | None = None,
    ) -> dict[str, Any]:
        k = top_k or self._config.CHAT_TOP_K
        parsed_preview = parse_query(message, history=history)
        use_price_fallback = parsed_preview.max_price is not None
        hits, parsed, threshold = self._retrieval.retrieve(
            message,
            top_k=k,
            strict_catalog=not use_price_fallback,
            fallback_if_empty=use_price_fallback,
            history=history,
        )
        if parsed.color:
            hits = [
                (meta, score)
                for meta, score in hits
                if product_matches_color(meta, parsed.color)
            ]
        context = format_product_context(hits)
        products = [
            product_card(
                meta,
                score=score,
                below_threshold=bool(meta.get("below_threshold")),
            )
            for meta, score in hits
        ]

        history_text = ""
        if history:
            lines = []
            for turn in history[-6:]:
                role = turn.get("role", "user")
                content = turn.get("content", "")
                lines.append(f"{role}: {content}")
            history_text = "\n".join(lines)

        enriched_message = message
        if history_text:
            enriched_message = (
                f"Historique récent:\n{history_text}\n\nQuestion actuelle: {message}"
            )

        if hits:
            llm_reply = ""
        else:
            llm_reply = ""
            if self._llm.is_available():
                llm_reply = self._llm.generate(
                    enriched_message,
                    "Le client cherche un produit du catalogue Taraji Store.",
                    context_label="AIDE RECHERCHE CATALOGUE",
                )
        reply = merge_chat_reply(
            llm_reply,
            hits,
            message,
            used_fallback=threshold.used_fallback,
            strict_empty=parsed.strict_catalog and not threshold.used_fallback,
            max_price=parsed.max_price,
            showcase=parsed.showcase,
            color_fr=parsed.color_fr,
            main_category=parsed.main_category,
            sub_category=parsed.sub_category,
            mode="product_rag",
        )

        return {
            "reply": reply,
            "intro": "",
            "intent": "product_search",
            "mode": "product_rag",
            "products": products,
            "sources": [
                {
                    "sku": meta.get("sku"),
                    "score": round(score, 4),
                    "title": meta.get("title"),
                    "below_threshold": bool(meta.get("below_threshold")),
                }
                for meta, score in hits
            ],
            "ollama_available": self._llm.is_available(),
            "query_expanded": parsed.expanded,
            "detected_category": parsed.main_category,
            "detected_sub_category": parsed.sub_category,
            "detected_product_type": parsed.product_type,
            "detected_color": parsed.color,
            "detected_color_fr": parsed.color_fr,
            "min_score_applied": threshold.min_score_applied,
            "used_fallback": threshold.used_fallback,
        }
