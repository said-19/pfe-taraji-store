from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

from app.config import Config

logger = logging.getLogger(__name__)


def resolve_embedding_model_path(config: type[Config] = Config) -> str:
    finetuned = Path(config.FINETUNED_EMBEDDING_PATH)
    if finetuned.is_dir() and (finetuned / "config.json").exists():
        logger.info("Modèle fine-tuné Taraji: %s", finetuned)
        return str(finetuned)
    return config.EMBEDDING_MODEL


@lru_cache(maxsize=2)
def get_embedding_model(model_path: str) -> SentenceTransformer:
    logger.info("Chargement embeddings: %s", model_path)
    return SentenceTransformer(model_path)


class Embedder:
    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        path = resolve_embedding_model_path(config)
        self._model = get_embedding_model(path)
        self._model_id = path

    @property
    def dimension(self) -> int:
        return int(self._model.get_sentence_embedding_dimension())

    def encode(self, texts: list[str], batch_size: int = 32) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dimension), dtype=np.float32)
        vectors = self._model.encode(
            texts,
            batch_size=batch_size,
            show_progress_bar=len(texts) > 50,
            convert_to_numpy=True,
            normalize_embeddings=True,
        )
        return np.asarray(vectors, dtype=np.float32)

    def encode_query(self, query: str) -> np.ndarray:
        return self.encode([query])[0]
