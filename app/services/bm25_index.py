from __future__ import annotations

import json
import logging
import re
from typing import Any

from app.config import Config

logger = logging.getLogger(__name__)


def _tokenize(text: str) -> list[str]:
    return re.findall(r"\w+", text.lower(), flags=re.UNICODE)


class Bm25Index:
    """Index lexical BM25 (complément FAISS pour mots-clés exacts)."""

    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        self._bm25 = None
        self._metadata: list[dict[str, Any]] = []
        self._path = config.DATA_DIR / "bm25_corpus.json"

    @property
    def is_ready(self) -> bool:
        return self._bm25 is not None and len(self._metadata) > 0

    @property
    def size(self) -> int:
        return len(self._metadata)

    @property
    def metadata(self) -> list[dict[str, Any]]:
        return list(self._metadata)

    def build(self, metadata: list[dict[str, Any]]) -> None:
        from rank_bm25 import BM25Okapi

        self._metadata = metadata
        corpus = [_tokenize(m.get("embedding_text", m.get("title", ""))) for m in metadata]
        self._bm25 = BM25Okapi(corpus)
        self._config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        with open(self._path, "w", encoding="utf-8") as f:
            json.dump({"count": len(metadata)}, f)
        logger.info("Index BM25 construit (%d docs)", len(metadata))

    def load(self, metadata: list[dict[str, Any]]) -> None:
        if not metadata:
            return
        self.build(metadata)

    def search(self, query: str, top_k: int = 20) -> list[tuple[dict[str, Any], float]]:
        if not self.is_ready:
            return []
        tokens = _tokenize(query)
        if not tokens:
            return []
        scores = self._bm25.get_scores(tokens)
        ranked = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)
        if top_k > 0:
            ranked = ranked[:top_k]
        out: list[tuple[dict[str, Any], float]] = []
        for idx, score in ranked:
            if score <= 0:
                continue
            out.append((self._metadata[idx], float(score)))
        return out
