from __future__ import annotations

import logging
from pathlib import Path

import httpx
import requests
from langchain_ollama import OllamaLLM as LangchainOllamaLLM

from app.config import Config

logger = logging.getLogger(__name__)

_PROMPTS_DIR = Path(__file__).resolve().parents[1] / "prompts"


def load_prompt(filename: str, *, default: str) -> str:
    path = _PROMPTS_DIR / filename
    if path.exists():
        return path.read_text(encoding="utf-8")
    return default


def load_system_prompt() -> str:
    return load_prompt(
        "ecommerce_assistant.txt",
        default=(
            "Tu es l'assistant e-commerce officiel de Taraji Store (Espérance Sportive de Tunis). "
            "Réponds en français, brièvement (1-2 phrases), sans SKU ni liens."
        ),
    )


class OllamaLLM:
    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        self._system = load_system_prompt()
        self._llm = LangchainOllamaLLM(
            base_url=config.OLLAMA_BASE_URL,
            model=config.OLLAMA_MODEL,
            temperature=0.25,
            client_kwargs={
                "timeout": httpx.Timeout(float(config.OLLAMA_TIMEOUT)),
            },
        )

    def is_available(self) -> bool:
        try:
            r = requests.get(f"{self._config.OLLAMA_BASE_URL}/api/tags", timeout=5)
            return r.status_code == 200
        except requests.RequestException:
            return False

    def generate(
        self,
        user_prompt: str,
        context: str = "",
        *,
        system_override: str | None = None,
        context_label: str = "CATALOGUE (produits pertinents)",
    ) -> str:
        full_prompt = self._build_prompt(
            user_prompt,
            context,
            system_override=system_override,
            context_label=context_label,
        )
        return self.generate_raw(full_prompt, user_prompt=user_prompt, context=context)

    def generate_raw(
        self,
        full_prompt: str,
        *,
        user_prompt: str = "",
        context: str = "",
    ) -> str:
        try:
            return self._llm.invoke(full_prompt).strip()
        except Exception as exc:
            logger.error("Ollama indisponible: %s", exc)
            return self._fallback_reply(user_prompt or full_prompt[:80], context)

    def _build_prompt(
        self,
        user_message: str,
        context: str,
        *,
        system_override: str | None = None,
        context_label: str = "CATALOGUE (produits pertinents)",
    ) -> str:
        system = system_override or self._system
        return f"""{system}

--- {context_label} ---
{context or "Aucune donnée pertinente pour cette requête."}

--- QUESTION CLIENT ---
{user_message}

--- CONSIGNES ---
- Réponds en 1 ou 2 phrases courtes maximum.
- N'utilise jamais de points de suspension (... ou …).
- Ne mentionne jamais : score, similarité, seuil, SKU, référence, FAISS, embeddings.
- N'inclus aucun lien URL, aucun chemin /p/, aucune liste de produits avec prix.
- Les fiches produits s'affichent automatiquement côté client : ne décris pas le catalogue.
- Ne invente rien hors du contexte fourni.
"""

    @staticmethod
    def _fallback_reply(user_message: str, context: str) -> str:
        if context.strip():
            return (
                "Bonjour cher supporter,\n\n"
                "Voici une sélection adaptée à votre demande sur Taraji Store."
            )
        return (
            "Bonjour cher supporter,\n\n"
            "Le service est temporairement limité. Reformulez votre question "
            "avec un produit ou une catégorie, ou réessayez dans quelques instants."
        )
