from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import faiss
import numpy as np

from app.config import Config

logger = logging.getLogger(__name__)


class VectorStore:
    """Index FAISS (cosine via vecteurs L2-normalisés + Inner Product)."""

    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        self._index: faiss.Index | None = None
        self._metadata: list[dict[str, Any]] = []
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)

    @property
    def is_ready(self) -> bool:
        return self._index is not None and len(self._metadata) > 0

    @property
    def size(self) -> int:
        return len(self._metadata)

    @property
    def metadata(self) -> list[dict[str, Any]]:
        return list(self._metadata)

    def build(self, embeddings: np.ndarray, metadata: list[dict[str, Any]]) -> None:
        if embeddings.shape[0] != len(metadata):
            raise ValueError("embeddings et metadata doivent avoir la même taille")
        if embeddings.shape[0] == 0:
            self._index = None
            self._metadata = []
            return

        dim = embeddings.shape[1]
        index = faiss.IndexFlatIP(dim)
        index.add(embeddings.astype(np.float32))
        self._index = index
        self._metadata = metadata
        self._persist(embeddings)

    def _persist(self, embeddings: np.ndarray) -> None:
        cfg = self._config
        faiss.write_index(self._index, str(cfg.FAISS_INDEX_PATH))
        with open(cfg.METADATA_PATH, "w", encoding="utf-8") as f:
            json.dump(self._metadata, f, ensure_ascii=False, indent=0)
        manifest = {
            "count": len(self._metadata),
            "dimension": int(embeddings.shape[1]) if embeddings.size else 0,
        }
        with open(cfg.MANIFEST_PATH, "w", encoding="utf-8") as f:
            json.dump(manifest, f)

    def load(self) -> bool:
        cfg = self._config
        if not cfg.FAISS_INDEX_PATH.exists() or not cfg.METADATA_PATH.exists():
            return False
        try:
            self._index = faiss.read_index(str(cfg.FAISS_INDEX_PATH))
            with open(cfg.METADATA_PATH, encoding="utf-8") as f:
                self._metadata = json.load(f)
            logger.info("Index FAISS chargé (%d produits)", len(self._metadata))
            return True
        except Exception as exc:
            logger.error("Échec chargement FAISS: %s", exc)
            return False

    def search(
        self, query_vector: np.ndarray, top_k: int = 8
    ) -> list[tuple[dict[str, Any], float]]:
        if not self.is_ready or self._index is None:
            return []
        k = min(top_k, self.size)
        q = np.asarray(query_vector, dtype=np.float32).reshape(1, -1)
        scores, indices = self._index.search(q, k)
        results: list[tuple[dict[str, Any], float]] = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self._metadata):
                continue
            results.append((self._metadata[idx], float(score)))
        return results
