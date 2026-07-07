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

    def _rank_chunks(
        self, message: str, top_k: int
    ) -> list[dict[str, str]]:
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
        return selected

    def static_answer(self, message: str) -> str:
        """Réponse directe issue de la base de connaissances (repli si LLM indisponible)."""
        selected = self._rank_chunks(message, top_k=1)
        if not selected:
            return (
                "Bonjour cher supporter,\n\n"
                "Pour toute question sur la livraison, les retours ou le paiement, "
                "contactez notre service client Taraji Store, nous vous répondrons rapidement."
            )
        top = selected[0]
        text = re.sub(r"\s+", " ", top["text"]).strip()
        snippet = text[:280].rsplit(" ", 1)[0].strip() if len(text) > 280 else text
        return f"Bonjour cher supporter,\n\n{top['title']} : {snippet}"

    def retrieve_support_context(self, message: str, top_k: int = 3) -> str:
        selected = self._rank_chunks(message, top_k=top_k)
        feedback = self._store.recent_feedback_snippets(5)
        parts = ["--- POLITIQUES & FAQ SITE ---"]
        for ch in selected:
            parts.append(f"## {ch['title']}\n{ch['text'][:2500]}")

        if feedback:
            parts.append("\n--- RETOURS CLIENTS RÉCENTS (tendances) ---")
            parts.extend(f"- {f}" for f in feedback)

        return "\n".join(parts)
