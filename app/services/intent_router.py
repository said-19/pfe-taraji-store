from __future__ import annotations

import re
from dataclasses import dataclass
from enum import Enum

from app.services.derja_normalizer import (
    extract_order_reference,
    is_order_tracking_message,
    normalize_derja_to_fr,
)


class ChatIntent(str, Enum):
    PRODUCT_SEARCH = "product_search"
    PRODUCT_COMPARE = "product_compare"
    PERSONALIZED_RECOMMEND = "personalized_recommend"
    PROMOTIONS = "promotions"
    ORDER_TRACKING = "order_tracking"
    SUPPORT = "support"
    MARKETING = "marketing"


@dataclass
class RoutedIntent:
    intent: ChatIntent
    confidence: float
    order_number: str | None = None
    compare_skus: list[str] | None = None
    normalized_message: str | None = None


_SKU_IN_TEXT = re.compile(r"\b(SKU-[A-Z0-9\-]+)\b", re.I)


def route_intent(message: str, *, has_user_context: bool = False) -> RoutedIntent:
    normalized, _ = normalize_derja_to_fr(message)
    lower = normalized.lower().strip()
    order_no = extract_order_reference(message) or extract_order_reference(normalized)

    if any(
        w in lower
        for w in (
            "campagne",
            "newsletter",
            "email marketing",
            "notification ciblée",
            "segment clients",
        )
    ):
        return RoutedIntent(
            ChatIntent.MARKETING, 0.9, normalized_message=normalized
        )

    if order_no or is_order_tracking_message(message) or is_order_tracking_message(
        normalized
    ):
        return RoutedIntent(
            ChatIntent.ORDER_TRACKING,
            0.93,
            order_number=order_no,
            normalized_message=normalized,
        )

    if any(
        w in lower
        for w in (
            "promo",
            "promotion",
            "réduction",
            "reduction",
            "coupon",
            "code promo",
            "offre",
            "soldes",
            "remise",
            "meilleures promos",
            "meilleure promo",
            "les promos",
            "les promotions",
            "takhfidh",
        )
    ):
        shopping_context = any(
            w in lower
            for w in (
                "produit",
                "produits",
                "article",
                "cherch",
                "cherche",
                "veux",
                "voudrais",
                "budget",
                "moins de",
                "maximum",
                "max ",
                "taille",
                "montre",
                "liste",
                "sous ",
                "collection",
                "nouveaut",
                "meilleure vente",
                "bestseller",
                "en promo",
                "en promotion",
            )
        )
        if not shopping_context:
            return RoutedIntent(
                ChatIntent.PROMOTIONS, 0.88, normalized_message=normalized
            )

    if any(
        w in lower
        for w in (
            "comparer",
            "compare",
            "différence entre",
            "difference entre",
            " vs ",
            "versus",
            "lequel choisir entre",
        )
    ):
        skus = [s.upper() for s in _SKU_IN_TEXT.findall(message)]
        return RoutedIntent(
            ChatIntent.PRODUCT_COMPARE,
            0.85,
            compare_skus=skus or None,
            normalized_message=normalized,
        )

    if has_user_context and any(
        w in lower
        for w in (
            "pour moi",
            "personnalis",
            "selon mes achats",
            "mon historique",
            "ma wishlist",
            "liste de souhaits",
            "recommande-moi",
            "recommande moi",
            "suggère-moi",
            "suggere moi",
            "comme d'habitude",
            "cross-sell",
            "compléter mon look",
        )
    ):
        return RoutedIntent(
            ChatIntent.PERSONALIZED_RECOMMEND,
            0.86,
            normalized_message=normalized,
        )

    if any(
        w in lower
        for w in (
            "livraison",
            "livrer",
            "livré",
            "delai",
            "délai",
            "expédition",
            "expedition",
            "transporteur",
            "colis",
            "retour",
            "retourner",
            "renvoyer",
            "remboursement",
            "rembourser",
            "échange",
            "echange",
            "paiement",
            "payer",
            "clic to pay",
            "espèces",
            "especes",
            "carte bancaire",
            "guide des tailles",
            "guide taille",
            "quelle taille",
            "cgv",
            "conditions générales",
            "conditions generales",
            "politique",
            "confidentialité",
            "rgpd",
            "disponibilité",
            "disponibilite",
            "disponible",
            "en stock",
            "rupture",
            "contact",
            "contacter",
            "téléphone",
            "telephone",
            "numéro",
            "service client",
            "assistance",
            "aide",
            "aidez",
            "faq",
            "garantie",
            "facture",
            "annuler",
            "annulation",
            "horaire",
            "magasin",
            "boutique physique",
        )
    ) and not any(
        w in lower
        for w in (
            "chercher",
            "cherche",
            "trouver",
            "acheter",
            "maillot",
            "chaussure",
            "montre-moi",
            "montre moi",
            "je veux",
            "propose",
        )
    ):
        return RoutedIntent(ChatIntent.SUPPORT, 0.8, normalized_message=normalized)

    return RoutedIntent(
        ChatIntent.PRODUCT_SEARCH, 0.7, normalized_message=normalized
    )
