from __future__ import annotations

import json
import logging
import threading
import time
from datetime import datetime, timezone
from typing import Any

from app.config import Config
from app.models.product import product_to_embedding_text
from app.services.bm25_index import Bm25Index
from app.services.embedder import Embedder, get_embedding_model, resolve_embedding_model_path
from app.services.mongo_client import ProductRepository
from app.services.vector_index import VectorStore

logger = logging.getLogger(__name__)


class ProductIndexer:
    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        self._repo = ProductRepository(config)
        self._embedder = Embedder(config)
        self.vector_store = VectorStore(config)
        self.bm25_index = Bm25Index(config)
        self._lock = threading.Lock()
        self._last_index_at: str | None = None
        if self.vector_store.load():
            self._load_bm25_from_metadata_file()

    def _load_bm25_from_metadata_file(self) -> None:
        path = self._config.METADATA_PATH
        if not path.exists():
            return
        try:
            with open(path, encoding="utf-8") as f:
                metadata = json.load(f)
            if metadata:
                self.bm25_index.build(metadata)
        except Exception as exc:
            logger.warning("BM25 non chargé: %s", exc)

    @property
    def last_index_at(self) -> str | None:
        return self._last_index_at

    def build_index(self, force: bool = False) -> dict[str, Any]:
        with self._lock:
            if self.vector_store.is_ready and not force:
                return {
                    "status": "skipped",
                    "indexed_count": self.vector_store.size,
                    "message": "Index déjà présent. Utilisez force=true pour reconstruire.",
                }

            products = self._repo.fetch_indexable_products()
            if not products:
                logger.warning("Aucun produit indexable trouvé dans MongoDB")
                return {"status": "empty", "indexed_count": 0}

            texts = [product_to_embedding_text(p) for p in products]
            logger.info("Génération embeddings pour %d produits…", len(texts))
            embeddings = self._embedder.encode(texts)

            metadata = [
                {
                    **p,
                    "embedding_text": texts[i],
                }
                for i, p in enumerate(products)
            ]
            self.vector_store.build(embeddings, metadata)
            self.bm25_index.build(metadata)
            self._last_index_at = datetime.now(timezone.utc).isoformat()

            manifest: dict[str, Any] = {}
            if self._config.MANIFEST_PATH.exists():
                with open(self._config.MANIFEST_PATH, encoding="utf-8") as f:
                    manifest = json.load(f)
            manifest["embedding_model"] = resolve_embedding_model_path(self._config)
            manifest["last_index_at"] = self._last_index_at
            with open(self._config.MANIFEST_PATH, "w", encoding="utf-8") as f:
                json.dump(manifest, f, indent=2)

            logger.info("Index FAISS reconstruit: %d produits", len(products))
            return {
                "status": "ok",
                "indexed_count": len(products),
                "last_index_at": self._last_index_at,
            }

    def schedule_reindex(self, debounce_sec: int | None = None) -> None:
        delay = debounce_sec if debounce_sec is not None else self._config.REINDEX_DEBOUNCE_SEC

        def _run():
            time.sleep(delay)
            try:
                self.build_index(force=True)
            except Exception as exc:
                logger.exception("Réindexation automatique échouée: %s", exc)

        threading.Thread(target=_run, daemon=True, name="reindex-debounce").start()

    def reload_embedding_model(self) -> None:
        """Après entraînement : invalide le cache et recharge le modèle."""
        get_embedding_model.cache_clear()
        self._embedder = Embedder(self._config)
