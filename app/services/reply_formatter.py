from __future__ import annotations

import re
from typing import Any

from app.catalog_labels import main_label, sub_label

PRODUCT_REPLY_INTRO = (
    "Bonjour cher supporter,\n\nVoici notre sélection :"
)
SUPPORTER_GREETING = "Bonjour cher supporter,"

_MAX_SENTENCES = 3
_MAX_CHARS = 320


def _category_phrase(
    main_category: str | None,
    sub_category: str | None,
) -> str:
    if sub_category:
        return sub_label(sub_category).lower()
    if main_category:
        return main_label(main_category).lower()
    return ""


def build_product_reply(
    *,
    count: int = 0,
    showcase: str | None = None,
    max_price: float | None = None,
    main_category: str | None = None,
    sub_category: str | None = None,
    color_fr: str | None = None,
    mode: str | None = None,
) -> str:
    """Intro courte et contextuelle quand des fiches produit sont affichées."""
    n = max(count, 1)
    plural = "s" if n > 1 else ""
    cat = _category_phrase(main_category, sub_category)

    if mode == "personalized":
        body = "Voici une sélection personnalisée selon votre profil supporter."
    elif mode == "compare":
        body = "Voici les deux articles à comparer."
    elif showcase == "promo" or mode == "promotions":
        body = f"Voici {n} article{plural} en promotion en ce moment."
    elif showcase == "nouveautes":
        body = f"Découvrez {n} nouveauté{plural} du catalogue Taraji Store."
    elif showcase == "bestsellers":
        body = f"Voici {n} de nos meilleures ventes du moment."
    elif showcase == "collection":
        body = f"Voici {n} article{plural} de cette collection."
    elif color_fr:
        if cat:
            body = f"Voici {n} article{plural} {cat} en {color_fr.lower()}."
        else:
            body = f"Voici {n} article{plural} en {color_fr.lower()}."
    elif max_price is not None and cat:
        body = (
            f"Voici {n} article{plural} {cat} "
            f"dans votre budget de {int(max_price)} TND."
        )
    elif max_price is not None:
        body = (
            f"Voici {n} article{plural} à {int(max_price)} TND ou moins."
        )
    elif cat:
        body = f"Voici {n} article{plural} {cat} correspondant à votre recherche."
    else:
        body = f"Voici {n} article{plural} les plus proches de votre recherche."

    return f"{SUPPORTER_GREETING}\n\n{body}"


def build_product_reply_from_result(result: dict[str, Any]) -> str:
    products = result.get("products") or []
    return build_product_reply(
        count=len(products),
        showcase=result.get("showcase"),
        max_price=result.get("max_price"),
        main_category=result.get("detected_category"),
        sub_category=result.get("detected_sub_category"),
        color_fr=result.get("detected_color_fr") or result.get("color_translated_fr"),
        mode=result.get("mode"),
    )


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
        "post /marketing",
        "api ",
    )
    return any(m in lower for m in markers)


def _strip_catalog_artifacts(text: str, *, keep_prices: bool = False) -> str:
    """Retire SKU, liens, chemins produit et listes catalogue du texte client.

    keep_prices : conserve les montants en TND (utile pour support et suivi commande).
    """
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
    if not keep_prices:
        cleaned = re.sub(
            r"\b\d+(?:[.,]\d+)?\s*(?:dt|dinar|tnd)\b", "", cleaned, flags=re.I
        )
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


def _clean_llm_reply(text: str, *, keep_prices: bool = False) -> str:
    cleaned = text.strip()
    if not cleaned or _is_technical(cleaned):
        return ""
    cleaned = _strip_catalog_artifacts(cleaned, keep_prices=keep_prices)
    if not cleaned:
        return ""
    cleaned = _limit_sentences(cleaned, max_sentences=4 if keep_prices else _MAX_SENTENCES)
    return cleaned.strip()


def _standard_product_reply() -> str:
    return PRODUCT_REPLY_INTRO


def format_product_block(_hits: list[tuple[dict[str, Any], float]]) -> str:
    """Les fiches produits sont affichées côté client — pas de bloc texte catalogue."""
    return ""


def clean_client_reply(
    text: str, *, with_greeting: bool = True, keep_prices: bool = False
) -> str:
    """Texte court affiché au client : sans SKU, liens ni pointillés.

    keep_prices : conserve les montants en TND (support, suivi commande).
    """
    cleaned = _clean_llm_reply(text, keep_prices=keep_prices)
    if not cleaned:
        return ""
    return _ensure_supporter_greeting(cleaned) if with_greeting else cleaned


# Modes où les montants en TND doivent rester visibles (frais, total, remboursement)
_PRICE_SAFE_MODES = {"support", "order_tracking", "promotions", "compare"}


def _merge_product_reply_with_extra(base: str, extra: str) -> str:
    extra_clean = clean_client_reply(extra, with_greeting=False)
    if not extra_clean:
        return base
    if extra_clean.lower() in base.lower():
        return base
    return f"{base}\n\n{extra_clean}"


def finalize_chat_response(result: dict[str, Any]) -> dict[str, Any]:
    """
    Avec fiches produit : intro contextuelle (+ détail promo si présent).
    Sinon : texte court nettoyé (pas de SKU, pas de liens, pas de pointillés).
    """
    out = dict(result)
    products = out.get("products") or []
    keep_prices = out.get("mode") in _PRICE_SAFE_MODES

    if products:
        base = build_product_reply_from_result(out)
        existing = str(out.get("reply") or "").strip()
        if existing and out.get("mode") in ("promotions", "promo"):
            out["reply"] = _merge_product_reply_with_extra(base, existing)
        elif existing and out.get("mode") == "personalized":
            personalized = clean_client_reply(existing, with_greeting=False)
            if personalized:
                out["reply"] = _merge_product_reply_with_extra(base, personalized)
            else:
                out["reply"] = base
        else:
            out["reply"] = base
        out["intro"] = ""
        return out

    reply = clean_client_reply(str(out.get("reply") or ""), keep_prices=keep_prices)
    if not reply:
        reply = merge_chat_reply(
            "",
            [],
            "",
            max_price=out.get("max_price"),
            showcase=out.get("showcase"),
            color_fr=out.get("detected_color_fr") or out.get("color_translated_fr"),
            main_category=out.get("detected_category"),
            sub_category=out.get("detected_sub_category"),
        )
    out["reply"] = reply
    intro = out.get("intro")
    if intro is not None:
        out["intro"] = clean_client_reply(
            str(intro), with_greeting=False, keep_prices=keep_prices
        )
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
    color_fr: str | None = None,
    main_category: str | None = None,
    sub_category: str | None = None,
    mode: str | None = None,
) -> str:
    _ = used_fallback, strict_empty, user_message, llm_reply

    if hits:
        return build_product_reply(
            count=len(hits),
            showcase=showcase,
            max_price=max_price,
            main_category=main_category,
            sub_category=sub_category,
            color_fr=color_fr,
            mode=mode,
        )

    cat = _category_phrase(main_category, sub_category)

    if max_price is not None and cat:
        return _ensure_supporter_greeting(
            f"Aucun article {cat} trouvé sous {int(max_price)} TND. "
            "Essayez un budget plus élevé ou une autre catégorie."
        )
    if max_price is not None:
        return _ensure_supporter_greeting(
            f"Aucun article trouvé avec un budget de {int(max_price)} TND. "
            "Essayez un montant plus élevé ou précisez une catégorie."
        )
    if color_fr:
        hint = f" en {color_fr.lower()}" if color_fr else ""
        return _ensure_supporter_greeting(
            f"Aucun article{hint} ne correspond pour le moment. "
            "Essayez une autre couleur ou une catégorie."
        )
    if showcase == "promo":
        return _ensure_supporter_greeting(
            "Aucune promotion active ne correspond à votre recherche pour le moment."
        )
    if showcase == "nouveautes":
        return _ensure_supporter_greeting(
            "Aucune nouveauté disponible pour le moment. Revenez bientôt."
        )
    if showcase == "bestsellers":
        return _ensure_supporter_greeting(
            "Le classement meilleures ventes est vide pour le moment."
        )
    if showcase == "collection":
        return _ensure_supporter_greeting(
            "Cette collection ne contient pas de produits visibles actuellement."
        )
    if cat:
        return _ensure_supporter_greeting(
            f"Aucun article {cat} ne correspond à votre recherche. "
            "Précisez une taille, une couleur ou un budget."
        )

    cleaned = clean_client_reply(llm_reply, with_greeting=False)
    if cleaned:
        return cleaned
    return _ensure_supporter_greeting(
        "Aucun article ne correspond à votre recherche. "
        "Précisez un produit, une catégorie, une couleur ou un budget en TND."
    )
