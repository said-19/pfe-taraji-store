from __future__ import annotations

import re
from typing import Any

PRODUCT_REPLY_INTRO = (
    "Bonjour cher supporter,\n\nVoici notre sélection :"
)
SUPPORTER_GREETING = "Bonjour cher supporter,"

_MAX_SENTENCES = 2
_MAX_CHARS = 220


def _ensure_supporter_greeting(text: str) -> str:
    cleaned = text.strip()
    if not cleaned:
        return cleaned
    lower = cleaned.lower()
    if lower.startswith("bonjour cher supporter"):
        return cleaned
    return f"{SUPPORTER_GREETING}\n\n{cleaned}"


def _is_technical(text: str) -> bool:
    lower = text.lower()
    markers = (
        "score",
        "similarité",
        "similarite",
        "seuil",
        "70 %",
        "70%",
        "pertinence",
        "━━━",
        "détails catalogue",
        "details catalogue",
        "faiss",
        "embedding",
        "below_threshold",
    )
    return any(m in lower for m in markers)


def _strip_catalog_artifacts(text: str) -> str:
    """Retire SKU, liens, chemins produit et listes catalogue du texte client."""
    cleaned = text
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    cleaned = re.sub(r"\bwww\.\S+", "", cleaned)
    cleaned = re.sub(r"\[[^\]]+\]\([^)]+\)", "", cleaned)
    cleaned = re.sub(r"\[[^\]]+\]", "", cleaned)
    cleaned = re.sub(r"\*\*([^*]+)\*\*", r"\1", cleaned)
    cleaned = re.sub(r"/p/[^\s\])>,]+", "", cleaned)
    cleaned = re.sub(r"\bSKU[-\s:]?[A-Z0-9\-]+\b", "", cleaned, flags=re.I)
    cleaned = re.sub(
        r"\b(?:sku|référence|reference|réf|ref)\s*[:#]?\s*[A-Z0-9\-]+\b",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\bvoir\s+(?:le\s+)?(?:produit|article)(?:\s*[:#]?\s*\S*)?",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\b(?:lien|link)\s*[:#]?\s*\S+",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(r"\b\d+(?:[.,]\d+)?\s*(?:dt|dinar|tnd)\b", "", cleaned, flags=re.I)
    cleaned = re.sub(r"^[•\-\*]\s*.+$", "", cleaned, flags=re.MULTILINE)
    cleaned = cleaned.replace("…", "").replace("...", "").replace("..", ".")
    cleaned = re.sub(r"\s{2,}", " ", cleaned)
    return cleaned.strip()


def _limit_sentences(text: str, max_sentences: int = _MAX_SENTENCES) -> str:
    """Garde au plus N phrases complètes, sans troncature par pointillés."""
    text = text.strip()
    if not text:
        return ""
    parts = re.split(r"(?<=[.!?])\s+", text)
    kept = [p.strip() for p in parts if p.strip()][:max_sentences]
    if kept:
        return " ".join(kept)
    if len(text) > _MAX_CHARS:
        return text[:_MAX_CHARS].rsplit(" ", 1)[0].strip()
    return text


def _clean_llm_reply(text: str) -> str:
    cleaned = text.strip()
    if not cleaned or _is_technical(cleaned):
        return ""
    cleaned = _strip_catalog_artifacts(cleaned)
    if not cleaned:
        return ""
    cleaned = _limit_sentences(cleaned)
    return cleaned.strip()


def _standard_product_reply() -> str:
    return PRODUCT_REPLY_INTRO


def format_product_block(_hits: list[tuple[dict[str, Any], float]]) -> str:
    """Les fiches produits sont affichées côté client — pas de bloc texte catalogue."""
    return ""


def clean_client_reply(text: str, *, with_greeting: bool = True) -> str:
    """Texte court affiché au client : sans SKU, liens ni pointillés."""
    cleaned = _clean_llm_reply(text)
    if not cleaned:
        return ""
    return _ensure_supporter_greeting(cleaned) if with_greeting else cleaned


def finalize_chat_response(result: dict[str, Any]) -> dict[str, Any]:
    """
    Avec fiches produit : intro fixe, seules les fiches changent.
    Sinon : texte court nettoyé (pas de SKU, pas de liens, pas de pointillés).
    """
    out = dict(result)
    products = out.get("products") or []

    if products:
        out["reply"] = _standard_product_reply()
        out["intro"] = ""
        return out

    reply = clean_client_reply(str(out.get("reply") or ""))
    out["reply"] = reply
    intro = out.get("intro")
    if intro is not None:
        out["intro"] = clean_client_reply(str(intro), with_greeting=False)
    return out


def merge_chat_reply(
    llm_reply: str,
    hits: list[tuple[dict[str, Any], float]],
    user_message: str,
    *,
    used_fallback: bool = False,
    strict_empty: bool = False,
    max_price: float | None = None,
    showcase: str | None = None,
) -> str:
    _ = used_fallback, strict_empty, user_message, llm_reply

    if hits:
        return _standard_product_reply()

    if max_price is not None:
        return (
            f"Aucun article trouvé avec un budget de {int(max_price)} TND. "
            "Essayez un montant plus élevé ou précisez une catégorie."
        )
    if showcase == "promo":
        return "Aucun produit en promotion ne correspond pour le moment."
    if showcase == "nouveautes":
        return "Aucune nouveauté disponible pour le moment."
    if showcase == "bestsellers":
        return "Aucun best-seller à afficher pour le moment."
    if showcase == "collection":
        return "Aucun produit trouvé dans cette collection."

    cleaned = clean_client_reply(llm_reply, with_greeting=False)
    if cleaned:
        return cleaned
    return (
        "Aucun article ne correspond à votre recherche. "
        "Précisez un produit, une catégorie ou un budget."
    )
