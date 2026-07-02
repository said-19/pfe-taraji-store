from __future__ import annotations

import logging

from flask import Blueprint, current_app, jsonify, request

logger = logging.getLogger(__name__)

from app.api.schemas import (
    parse_chat_body,
    parse_marketing_body,
    parse_order_track_body,
    parse_recommend_body,
    parse_search_body,
)
from app.services.assistant_service import EcommerceAssistantService
from app.config import Config
from app.services.indexer import ProductIndexer
from app.services.mongo_client import ProductRepository
from app.services.recommend_service import RecommendService
from app.services.search_service import SemanticSearchService

api_bp = Blueprint("api", __name__)


def _indexer() -> ProductIndexer:
    return current_app.config["INDEXER"]


@api_bp.get("/health")
def health():
    repo = ProductRepository()
    mongo_ok = False
    try:
        mongo_ok = repo.ping()
    except Exception:
        pass
    indexer = _indexer()
    from app.services.llm_ollama import OllamaLLM

    llm = OllamaLLM()
    return jsonify(
        {
            "status": "ok",
            "service": "taraji-ecommerce-assistant",
            "mongodb": mongo_ok,
            "faiss_indexed": indexer.vector_store.size,
            "ollama": llm.is_available(),
            "last_index_at": indexer.last_index_at,
        }
    )


@api_bp.post("/chat")
def chat():
    body = parse_chat_body(request.get_json(silent=True))
    if not body["message"]:
        return jsonify({"error": "Le champ « message » est requis."}), 400

    service = EcommerceAssistantService(_indexer())
    result = service.chat(
        body["message"],
        history=body["history"],
        top_k=body["top_k"],
        user_id=body["user_id"],
        email=body["email"],
        order_number=body["order_number"],
    )
    return jsonify(result)


@api_bp.post("/order/track")
def track_order():
    body = parse_order_track_body(request.get_json(silent=True))
    if not body["order_number"] and not body["email"] and not body["user_id"]:
        return jsonify(
            {
                "error": "Fournissez order_number, email ou user_id pour le suivi commande."
            }
        ), 400
    service = EcommerceAssistantService(_indexer())
    result = service.track_order(**body)
    return jsonify(result)


@api_bp.post("/marketing/campaign")
def marketing_campaign():
    body = parse_marketing_body(request.get_json(silent=True))
    service = EcommerceAssistantService(_indexer())
    result = service.generate_campaign(**body)
    return jsonify(result)


@api_bp.get("/promotions")
def list_promotions():
    from app.services.promotion_service import PromotionService

    return jsonify(PromotionService().list_promotions_payload())


@api_bp.post("/recommend")
def recommend():
    body = parse_recommend_body(request.get_json(silent=True))
    if not body["sku"] and not body["query"]:
        return jsonify(
            {"error": "Fournissez « sku » (produit source) ou « query » (intention)."}
        ), 400

    if body.get("personalized") and (body.get("user_id") or body.get("email")):
        assistant = EcommerceAssistantService(_indexer())
        result = assistant.chat(
            body.get("query") or "Recommandez-moi des articles adaptés à mon profil",
            user_id=body.get("user_id"),
            email=body.get("email"),
            top_k=body.get("limit"),
        )
        return jsonify(result)

    service = RecommendService(_indexer())
    result = service.recommend(**body)
    return jsonify(result)


@api_bp.post("/search")
def search():
    body = parse_search_body(request.get_json(silent=True))
    if not body["query"]:
        return jsonify({"error": "Le champ « query » est requis."}), 400

    service = SemanticSearchService(_indexer())
    result = service.search(**body)
    return jsonify(result)


@api_bp.post("/train")
def train_embeddings():
    """Lance le fine-tuning (long). Préférez : python scripts/train_embeddings.py"""
    import threading

    from app.training.train_runner import run_training

    data = request.get_json(silent=True) or {}
    epochs = int(data.get("epochs", 3))

    def _job():
        try:
            run_training(epochs=epochs, batch_size=16, reindex=True)
        except Exception as exc:
            logger.exception("Entraînement échoué: %s", exc)

    threading.Thread(target=_job, daemon=True, name="train-embeddings").start()
    return jsonify(
        {
            "status": "started",
            "message": f"Entraînement démarré ({epochs} epochs). Surveillez les logs Flask.",
        }
    )


@api_bp.post("/reindex")
def reindex():
    data = request.get_json(silent=True) or {}
    force = bool(data.get("force", True))
    indexer = _indexer()
    result = indexer.build_index(force=force)
    return jsonify(result)


@api_bp.get("/")
def root():
    return jsonify(
        {
            "service": "Taraji Store — Assistant e-commerce intelligent",
            "endpoints": {
                "POST /chat": "Assistant multi-intentions (produits, promos, commande, support)",
                "POST /order/track": "Suivi commande",
                "POST /marketing/campaign": "Génération campagne marketing",
                "GET /promotions": "Promotions et codes actifs",
                "POST /recommend": "Recommandations hybrides + personnalisation",
                "POST /search": "Recherche sémantique vectorielle",
                "POST /reindex": "Reconstruction index FAISS",
                "POST /train": "Fine-tuning embeddings Taraji",
                "GET /health": "État des services",
            },
        }
    )
