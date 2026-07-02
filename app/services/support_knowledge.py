from __future__ import annotations

import re
from typing import Any

from app.services.mongo_store import MongoStore

_TOPIC_KEYWORDS: dict[str, tuple[str, ...]] = {
    "livraison": (
        "livraison",
        "livrer",
        "délai",
        "delai",
        "expédition",
        "expedition",
        "colis",
        "transporteur",
        "8 tnd",
        "livreur",
    ),
    "cgv": (
        "cgv",
        "conditions",
        "générales",
        "generales",
        "contrat",
        "vente",
    ),
    "privacy": ("confidentialité", "données personnelles", "rgpd", "privacy"),
    "retour": (
        "retour",
        "échange",
        "echange",
        "remboursement",
        "renvoyer",
        "annuler commande",
    ),
    "paiement": (
        "paiement",
        "payer",
        "carte",
        "clic to pay",
        "espèces",
        "especes",
        "cod",
        "livreur",
    ),
    "taille": (
        "taille",
        "guide",
        "coupe",
        "pointure",
        "fit",
    ),
}


class SupportKnowledgeService:
    def __init__(self, store: MongoStore | None = None) -> None:
        self._store = store or MongoStore()
        self._chunks: list[dict[str, str]] | None = None

    def _load_chunks(self) -> list[dict[str, str]]:
        if self._chunks is None:
            self._chunks = self._store.legal_knowledge_chunks()
        return self._chunks

    def retrieve_support_context(self, message: str, top_k: int = 3) -> str:
        lower = message.lower()
        chunks = self._load_chunks()
        scored: list[tuple[dict[str, str], float]] = []

        for ch in chunks:
            cid = ch["id"]
            keywords = _TOPIC_KEYWORDS.get(cid, ())
            score = sum(1.0 for kw in keywords if kw in lower)
            # mots dans le texte légal
            for word in re.findall(r"\w{4,}", lower):
                if word in ch["text"].lower():
                    score += 0.15
            if score > 0:
                scored.append((ch, score))

        scored.sort(key=lambda x: x[1], reverse=True)
        selected = [c for c, _ in scored[:top_k]]

        if not selected and chunks:
            # défaut livraison + cgv pour questions générales
            selected = chunks[:2]

        feedback = self._store.recent_feedback_snippets(5)
        parts = ["--- POLITIQUES & FAQ SITE ---"]
        for ch in selected:
            parts.append(f"## {ch['title']}\n{ch['text'][:2500]}")

        if feedback:
            parts.append("\n--- RETOURS CLIENTS RÉCENTS (tendances) ---")
            parts.extend(f"- {f}" for f in feedback)

        return "\n".join(parts)
