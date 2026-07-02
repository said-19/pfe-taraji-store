import os
from pathlib import Path

from dotenv import load_dotenv

_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(_ROOT / ".env")


class Config:
    ROOT_DIR = _ROOT
    DATA_DIR = Path(os.getenv("DATA_DIR", str(_ROOT / "data"))).resolve()
    FLASK_PORT = int(os.getenv("FLASK_PORT", "5001"))
    DEBUG = os.getenv("FLASK_DEBUG", "false").lower() in ("1", "true", "yes")

    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/taraji-store")
    MONGODB_DB = os.getenv("MONGODB_DB", "taraji-store")
    MONGODB_COLLECTION = os.getenv("MONGODB_COLLECTION", "products")
    ORDERS_COLLECTION = os.getenv("MONGODB_ORDERS_COLLECTION", "orders")
    WISHLIST_COLLECTION = os.getenv("MONGODB_WISHLIST_COLLECTION", "wishlist_items")
    USERS_COLLECTION = os.getenv("MONGODB_USERS_COLLECTION", "users")
    PROMOTIONS_COLLECTION = os.getenv("MONGODB_PROMOTIONS_COLLECTION", "promotions")
    CLIENT_FEEDBACK_COLLECTION = os.getenv(
        "MONGODB_CLIENT_FEEDBACK_COLLECTION", "client_feedback"
    )
    NEWSLETTER_COLLECTION = os.getenv(
        "MONGODB_NEWSLETTER_COLLECTION", "newsletter_subscribers"
    )
    CART_ABANDONMENT_COLLECTION = os.getenv(
        "MONGODB_CART_ABANDONMENT_COLLECTION", "cart_abandonment_feedbacks"
    )
    SITE_FOOTER_COLLECTION = os.getenv("MONGODB_SITE_FOOTER_COLLECTION", "site_footer")
    SITE_LAYOUT_COLLECTION = os.getenv("MONGODB_SITE_LAYOUT_COLLECTION", "site_layout")

    CORS_ORIGINS = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001",
        ).split(",")
        if o.strip()
    ]

    OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
    OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")
    OLLAMA_TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "120"))

    EMBEDDING_MODEL = os.getenv(
        "EMBEDDING_MODEL", "paraphrase-multilingual-MiniLM-L12-v2"
    )
    # Modèle fine-tuné (scripts/train_embeddings.py) — prioritaire si le dossier existe
    FINETUNED_EMBEDDING_PATH = os.getenv(
        "FINETUNED_EMBEDDING_PATH", str(DATA_DIR / "models" / "taraji-embeddings")
    )

    USE_RERANKER = os.getenv("USE_RERANKER", "true").lower() in ("1", "true", "yes")
    RERANKER_MODEL = os.getenv(
        "RERANKER_MODEL", "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1"
    )
    RETRIEVAL_CANDIDATES = int(os.getenv("RETRIEVAL_CANDIDATES", "40"))

    MIN_RELEVANCE_SCORE = float(os.getenv("MIN_RELEVANCE_SCORE", "0.38"))
    SCORE_FALLBACK_IF_EMPTY = os.getenv("SCORE_FALLBACK_IF_EMPTY", "true").lower() in (
        "1",
        "true",
        "yes",
    )
    # Chat : pas de produit « fallback » si rien ne dépasse le seuil
    CHAT_STRICT_CATALOG = os.getenv("CHAT_STRICT_CATALOG", "true").lower() in (
        "1",
        "true",
        "yes",
    )

    FAISS_TOP_K = int(os.getenv("FAISS_TOP_K", "8"))
    CHAT_TOP_K = int(os.getenv("CHAT_TOP_K", "5"))  # fiches détaillées affichées
    SEARCH_TOP_K = int(os.getenv("SEARCH_TOP_K", "20"))
    RECOMMEND_TOP_K = int(os.getenv("RECOMMEND_TOP_K", "12"))

    WATCH_MONGODB = os.getenv("WATCH_MONGODB", "true").lower() in ("1", "true", "yes")
    REINDEX_DEBOUNCE_SEC = int(os.getenv("REINDEX_DEBOUNCE_SEC", "45"))

    NEST_BACKEND_URL = os.getenv("NEST_BACKEND_URL", "http://127.0.0.1:3001").rstrip(
        "/"
    )

    FAISS_INDEX_PATH = DATA_DIR / "faiss.index"
    METADATA_PATH = DATA_DIR / "metadata.json"
    MANIFEST_PATH = DATA_DIR / "index_manifest.json"
