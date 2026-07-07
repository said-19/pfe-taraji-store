from __future__ import annotations

from dataclasses import replace
from typing import Any

from app.config import Config
from app.models.product import product_card
from app.services.indexer import ProductIndexer
from app.services.intent_router import ChatIntent, route_intent
from app.services.llm_ollama import OllamaLLM, load_prompt
from app.services.marketing_service import MarketingCampaignService
from app.services.mongo_store import MongoStore
from app.services.order_service import OrderTrackerService
from app.services.personalization_service import PersonalizationService
from app.services.product_compare import ProductCompareService
from app.services.promotion_service import PromotionService
from app.services.catalog_list_service import CatalogListService
from app.services.rag_service import RagChatService, format_product_context
from app.services.color_product_search import search_products_by_derja_color
from app.services.recommend_service import RecommendService
from app.services.reply_formatter import (
    clean_client_reply,
    finalize_chat_response,
    merge_chat_reply,
)
from app.services.support_knowledge import SupportKnowledgeService
from app.services.derja_normalizer import (
    extract_order_from_conversation,
    normalize_derja_to_fr,
    prepare_user_message,
)
from app.services.query_processor import parse_query

_ORDER_REFERENCE_PROMPT = (
    "Bonjour cher supporter,\n\n"
    "Pour le statut de votre commande et la livraison, "
    "envoyez votre référence de commande reçue par e-mail après l'achat."
)


class EcommerceAssistantService:
    """Orchestrateur : produits RAG, promos, commandes, support, personnalisation."""

    def __init__(self, indexer: ProductIndexer, config: type[Config] = Config) -> None:
        self._config = config
        self._indexer = indexer
        self._store = MongoStore(config)
        self._rag = RagChatService(indexer, config)
        self._recommend = RecommendService(indexer, config)
        self._orders = OrderTrackerService(self._store)
        self._promos = PromotionService(self._store)
        self._personal = PersonalizationService(self._store)
        self._support = SupportKnowledgeService(self._store)
        self._compare = ProductCompareService(indexer, self._store, config)
        self._marketing = MarketingCampaignService(self._store)
        self._llm = OllamaLLM(config)

    def chat(
        self,
        message: str,
        *,
        history: list[dict[str, str]] | None = None,
        top_k: int | None = None,
        user_id: str | None = None,
        email: str | None = None,
        order_number: str | None = None,
    ) -> dict[str, Any]:
        has_user = bool(user_id or email)
        normalized, derja_used = normalize_derja_to_fr(message)
        order_number = (
            order_number
            or extract_order_from_conversation(message, history)
            or extract_order_from_conversation(normalized, history)
        )

        routed = route_intent(message, has_user_context=has_user)
        if order_number:
            routed.order_number = order_number

        work_message = routed.normalized_message or normalized
        enriched = self._enrich_with_history(work_message, history)

        if routed.intent == ChatIntent.ORDER_TRACKING:
            result = self._handle_order(
                enriched,
                routed=routed,
                user_id=user_id,
                email=email,
                order_number=order_number or routed.order_number,
            )
            if derja_used:
                result["derja_normalized"] = True
            return self._finalize_response(result)
        if routed.intent == ChatIntent.PROMOTIONS:
            return self._finalize_response(self._handle_promotions(enriched))
        if routed.intent == ChatIntent.SUPPORT:
            return self._finalize_response(self._handle_support(enriched))
        if routed.intent == ChatIntent.PRODUCT_COMPARE:
            return self._finalize_response(
                self._handle_compare(
                    work_message, routed=routed, top_k=top_k, history=history
                )
            )
        if routed.intent == ChatIntent.PERSONALIZED_RECOMMEND:
            return self._finalize_response(
                self._handle_personalized(
                    enriched, user_id=user_id, email=email, top_k=top_k
                )
            )
        if routed.intent == ChatIntent.MARKETING:
            return self._finalize_response(self._handle_marketing_hint(enriched))

        result = self._handle_product_search(
            message, top_k=top_k, history=history
        )
        if result.get("detected_color"):
            result["color_translated_en"] = result["detected_color"]
        if result.get("detected_color_fr"):
            result["color_translated_fr"] = result["detected_color_fr"]
        prepared = prepare_user_message(message, history)
        if prepared.get("derja_used"):
            result["derja_normalized"] = True
            result["query_normalized"] = prepared.get("normalized")
        if prepared.get("derja_color_token"):
            result["derja_color_token"] = prepared.get("derja_color_token")
        if prepared.get("translated_en"):
            result["query_translated_en"] = prepared.get("translated_en")
        return self._finalize_response(result)

    def track_order(
        self,
        *,
        order_number: str | None = None,
        email: str | None = None,
        user_id: str | None = None,
    ) -> dict[str, Any]:
        if not order_number:
            return {
                "found": False,
                "reply": _ORDER_REFERENCE_PROMPT,
                "needs_order_reference": True,
            }
        tracked = self._orders.track(order_number=order_number)
        if not tracked.get("found"):
            return tracked

        system = load_prompt("order_system.txt", default="Assistant suivi commande.")
        llm_reply = self._llm.generate(
            f"Où en est ma commande {tracked['order']['orderNumber']} ?",
            tracked["context"] + "\n\n" + tracked.get("eta_hint", ""),
            system_override=system,
            context_label="COMMANDE",
        )
        tracked["reply"] = llm_reply
        return tracked

    def generate_campaign(
        self,
        *,
        segment_description: str,
        product_keyword: str | None = None,
        months_ago: int = 6,
        channel: str = "email",
    ) -> dict[str, Any]:
        return self._marketing.build_campaign(
            segment_description=segment_description,
            product_keyword=product_keyword,
            months_ago=months_ago,
            channel=channel,
        )

    def _handle_product_search(
        self,
        message: str,
        *,
        top_k: int | None,
        history: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        k = top_k or self._config.CHAT_TOP_K
        parsed = parse_query(message, history=history)
        catalog = CatalogListService(self._store)

        use_catalog = bool(
            parsed.showcase
            or parsed.max_price is not None
            or parsed.main_category
            or parsed.sub_category
        )
        if use_catalog:
            hits = catalog.list_for_query(parsed, limit=k)
            if hits or parsed.showcase or parsed.max_price is not None:
                mode = f"catalog_{parsed.showcase or 'filter'}"
                result = catalog.build_chat_result(hits, parsed, mode=mode)
                result["ollama_available"] = self._llm.is_available()
                return result

        color_result = search_products_by_derja_color(
            message,
            history=history,
            top_k=k,
            config=self._config,
            indexer=self._indexer,
        )
        if color_result is not None:
            color_result["intent"] = ChatIntent.PRODUCT_SEARCH.value
            color_result["ollama_available"] = self._llm.is_available()
            return color_result

        result = self._rag.chat(message, top_k=k, history=history)
        if not result.get("products") and parsed.max_price is not None:
            hits = catalog.list_for_query(parsed, limit=k)
            if hits:
                fb = catalog.build_chat_result(hits, parsed, mode="catalog_budget_fallback")
                fb["ollama_available"] = self._llm.is_available()
                return fb
        result["intent"] = ChatIntent.PRODUCT_SEARCH.value
        result["mode"] = "product_rag"
        return result

    def _handle_personalized(
        self,
        message: str,
        *,
        user_id: str | None,
        email: str | None,
        top_k: int | None,
    ) -> dict[str, Any]:
        profile = self._personal.build_user_profile(user_id=user_id, email=email)
        if not profile:
            return {
                "reply": (
                    "Bonjour cher supporter,\n\n"
                    "Pour des recommandations basées sur vos achats, connectez-vous à votre "
                    "compte Taraji Store. Dites-moi ce que vous cherchez en attendant."
                ),
                "intro": "",
                "products": [],
                "intent": ChatIntent.PERSONALIZED_RECOMMEND.value,
                "mode": "personalized",
                "personalized": False,
                "ollama_available": self._llm.is_available(),
            }

        query = self._personal.recommendation_query_from_profile(profile)
        rec = self._recommend.recommend(
            query=query,
            limit=top_k or self._config.CHAT_TOP_K,
            main_category=(
                profile.get("top_categories") or [None]
            )[0],
        )
        profile_ctx = self._personal.profile_context_text(profile)
        product_ctx = "\n".join(
            f"- {i['title']} — {i.get('reason', '')}"
            for i in rec.get("items", [])[:8]
        )
        llm_reply = self._llm.generate(
            message,
            profile_ctx + "\n\nProduits recommandés:\n" + product_ctx,
            context_label="PROFIL CLIENT & SUGGESTIONS",
        )
        reply = merge_chat_reply(llm_reply, rec.get("items", []), message)

        return {
            "reply": reply,
            "intro": "",
            "products": rec.get("items", []),
            "sources": [],
            "intent": ChatIntent.PERSONALIZED_RECOMMEND.value,
            "mode": "personalized",
            "personalized": True,
            "profile_summary": {
                "order_count": profile.get("order_count"),
                "top_categories": profile.get("top_categories"),
                "wishlist_count": len(profile.get("wishlist_skus") or []),
            },
            "strategy": rec.get("strategy"),
            "ollama_available": self._llm.is_available(),
        }

    def _handle_promotions(self, message: str) -> dict[str, Any]:
        payload = self._promos.list_promotions_payload()
        parsed = parse_query(message)
        catalog = CatalogListService(self._store)
        parsed_promo = replace(parse_query(message), showcase="promo")
        hits = catalog.list_for_query(parsed_promo, limit=self._config.CHAT_TOP_K)
        products = (
            [product_card(meta, score=score) for meta, score in hits]
            if hits
            else self._promos.promoted_product_cards()
        )
        if parsed.max_price is not None:
            cap = float(parsed.max_price)
            products = [p for p in products if float(p.get("price") or 0) <= cap]
        structured_reply = clean_client_reply(self._promos.format_promotions_reply())
        if parsed.max_price is not None and not products:
            structured_reply = merge_chat_reply(
                "",
                [],
                message,
                max_price=parsed.max_price,
                showcase="promo",
            )
        return {
            "reply": structured_reply,
            "intro": "",
            "products": products,
            "intent": ChatIntent.PROMOTIONS.value,
            "mode": "promotions",
            "promotions": payload,
            "max_price": parsed.max_price,
            "ollama_available": self._llm.is_available(),
        }

    def _handle_support(self, message: str) -> dict[str, Any]:
        ctx = self._support.retrieve_support_context(message)
        if self._llm.is_available():
            system = load_prompt(
                "support_system.txt", default="Support client Taraji Store."
            )
            llm_reply = self._llm.generate(
                message,
                ctx,
                system_override=system,
                context_label="POLITIQUES & AIDE",
            )
        else:
            llm_reply = self._support.static_answer(message)
        return {
            "reply": llm_reply,
            "intro": "",
            "products": [],
            "intent": ChatIntent.SUPPORT.value,
            "mode": "support",
            "ollama_available": self._llm.is_available(),
        }

    def _handle_order(
        self,
        message: str,
        *,
        routed,
        user_id: str | None,
        email: str | None,
        order_number: str | None,
    ) -> dict[str, Any]:
        ref = order_number or routed.order_number

        if not ref:
            return {
                "reply": _ORDER_REFERENCE_PROMPT,
                "intro": "",
                "products": [],
                "intent": ChatIntent.ORDER_TRACKING.value,
                "mode": "order_tracking",
                "order": None,
                "needs_order_reference": True,
                "ollama_available": self._llm.is_available(),
            }

        tracked = self._orders.track(order_number=ref)
        if not tracked.get("found"):
            reply = clean_client_reply(
                f"Aucune commande trouvée pour la référence « {ref} ». "
                "Vérifiez le numéro dans votre e-mail de confirmation."
            )
            return {
                "reply": reply,
                "intro": "",
                "products": [],
                "intent": ChatIntent.ORDER_TRACKING.value,
                "mode": "order_tracking",
                "order": None,
                "needs_order_reference": not ref,
                "ollama_available": self._llm.is_available(),
            }

        system = load_prompt("order_system.txt", default="Suivi commande.")
        full_ctx = tracked["context"] + "\n\n" + tracked.get("eta_hint", "")
        llm_reply = self._llm.generate(
            message,
            full_ctx,
            system_override=system,
            context_label="COMMANDE CLIENT",
        )
        return {
            "reply": llm_reply,
            "intro": "",
            "products": [],
            "intent": ChatIntent.ORDER_TRACKING.value,
            "mode": "order_tracking",
            "order": tracked.get("order"),
            "eta_hint": tracked.get("eta_hint"),
            "ollama_available": self._llm.is_available(),
        }

    def _handle_compare(
        self,
        message: str,
        *,
        routed,
        top_k: int | None,
        history: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        cmp = self._compare.compare(
            message, skus=routed.compare_skus, limit=2
        )
        if cmp["count"] < 2:
            return self._handle_product_search(message, top_k=top_k, history=history)

        llm_reply = self._llm.generate(
            message,
            cmp["context"],
            context_label="COMPARAISON PRODUITS",
        )
        return {
            "reply": llm_reply,
            "intro": "",
            "products": cmp["products"],
            "intent": ChatIntent.PRODUCT_COMPARE.value,
            "mode": "compare",
            "ollama_available": self._llm.is_available(),
        }

    def _handle_marketing_hint(self, message: str) -> dict[str, Any]:
        return {
            "reply": (
                "Bonjour cher supporter,\n\n"
                "Les campagnes marketing (newsletter, relances clients) sont gérées "
                "par l'équipe admin Taraji Store. Dites-moi plutôt ce que vous cherchez "
                "dans le catalogue : maillot, survêtement, accessoire ou promo."
            ),
            "intro": "",
            "products": [],
            "intent": ChatIntent.MARKETING.value,
            "mode": "marketing_info",
            "ollama_available": self._llm.is_available(),
        }

    @staticmethod
    def _finalize_response(result: dict[str, Any]) -> dict[str, Any]:
        return finalize_chat_response(result)

    @staticmethod
    def _enrich_with_history(
        message: str, history: list[dict[str, str]] | None
    ) -> str:
        if not history:
            return message
        lines = []
        for turn in history[-6:]:
            lines.append(f"{turn.get('role', 'user')}: {turn.get('content', '')}")
        return f"Historique:\n" + "\n".join(lines) + f"\n\nQuestion: {message}"
