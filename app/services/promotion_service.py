from __future__ import annotations

from typing import Any

from app.catalog_labels import main_label
from app.models.product import normalize_product, product_card
from app.services.mongo_store import MongoStore


class PromotionService:
    def __init__(self, store: MongoStore | None = None) -> None:
        self._store = store or MongoStore()

    def gather_promotions_context(self) -> str:
        promos = self._store.list_active_promotions()
        coupons = self._store.list_active_coupon_codes()
        goal = self._store.cart_goal_settings()

        lines: list[str] = ["--- PROMOTIONS CATALOGUE ---"]
        if not promos:
            lines.append("Aucune promotion catalogue active pour le moment.")
        for p in promos:
            scope = p.get("scope", "product")
            label = p.get("label") or "Promotion"
            discount = ""
            if p.get("percentOff"):
                discount = f"-{p['percentOff']}%"
            elif p.get("fixedOff"):
                discount = f"-{p['fixedOff']} TND"
            target = p.get("sku") or p.get("subCategoryKey") or p.get("collectionSlug") or scope
            lines.append(f"- {label} {discount} (cible: {target})")

        lines.append("\n--- CODES PROMO PANIER ---")
        if not coupons:
            lines.append("Aucun code promo panier actif.")
        for c in coupons:
            parts = [f"Code {c['code']}"]
            if c.get("discountPercent"):
                parts.append(f"{c['discountPercent']}%")
            if c.get("discountTnd"):
                parts.append(f"{c['discountTnd']} TND")
            if c.get("targetMainCategories"):
                parts.append(
                    "catégories: "
                    + ", ".join(main_label(x) for x in c["targetMainCategories"])
                )
            lines.append(" — ".join(parts))

        if goal.get("enabled"):
            lines.append("\n--- OBJECTIF PANIER ---")
            lines.append(
                f"Type: {goal.get('type')} — seuil {goal.get('targetTnd')} TND — "
                f"récompense: {goal.get('rewardLabel') or goal.get('rewardValue')}"
            )
        return "\n".join(lines)

    def suggest_coupon_for_skus(
        self, skus: list[str], main_categories: list[str] | None = None
    ) -> dict[str, Any] | None:
        coupons = self._store.list_active_coupon_codes()
        mains = set(main_categories or [])
        best: dict[str, Any] | None = None
        for c in coupons:
            targets = set(c.get("targetSkus") or [])
            if targets and not (set(skus) & targets):
                cat_targets = set(c.get("targetMainCategories") or [])
                if cat_targets and not (mains & cat_targets):
                    continue
            if not best:
                best = c
        return best

    def list_promotions_payload(self) -> dict[str, Any]:
        return {
            "catalog_promotions": self._store.list_active_promotions(),
            "coupon_codes": self._store.list_active_coupon_codes(),
            "cart_goal": self._store.cart_goal_settings(),
        }

    def format_promotions_reply(self) -> str:
        """Réponse courte : codes promo et offres, sans SKU ni liens."""
        promos = self._store.list_active_promotions()
        coupons = self._store.list_active_coupon_codes()
        goal = self._store.cart_goal_settings()
        lines: list[str] = []

        if coupons:
            codes = []
            for c in coupons:
                code = str(c.get("code") or "").strip().upper()
                if not code:
                    continue
                if c.get("discountPercent"):
                    codes.append(f"{code} ({c['discountPercent']}%)")
                elif c.get("discountTnd"):
                    codes.append(f"{code} ({c['discountTnd']} TND)")
                else:
                    codes.append(code)
            if codes:
                lines.append("Codes promo au panier : " + ", ".join(codes[:4]) + ".")

        if promos:
            labels = []
            for p in promos[:4]:
                label = str(p.get("label") or "Promotion").strip()
                discount = ""
                if p.get("percentOff"):
                    discount = f" {p['percentOff']}%"
                elif p.get("fixedOff"):
                    discount = f" {p['fixedOff']} TND"
                labels.append(f"{label}{discount}".strip())
            if labels:
                lines.append("Promotions en cours : " + ", ".join(labels) + ".")

        if goal.get("enabled"):
            lines.append(
                f"Objectif panier : {goal.get('rewardLabel') or goal.get('rewardValue')} "
                f"dès {goal.get('targetTnd')} TND."
            )

        if not lines:
            return "Aucune promotion active pour le moment."
        return " ".join(lines)

    def promoted_product_cards(self) -> list[dict[str, Any]]:
        """Fiches produits liées aux promos (SKU catalogue ou cibles code promo)."""
        seen: set[str] = set()
        cards: list[dict[str, Any]] = []

        for promo in self._store.list_active_promotions():
            sku = str(promo.get("sku") or "").strip()
            if sku and sku not in seen:
                doc = self._store.find_product_by_sku(sku)
                if doc:
                    seen.add(sku)
                    cards.append(product_card(normalize_product(doc)))

        for coupon in self._store.list_active_coupon_codes():
            for raw_sku in coupon.get("targetSkus") or []:
                sku = str(raw_sku or "").strip()
                if not sku or sku in seen:
                    continue
                doc = self._store.find_product_by_sku(sku)
                if doc:
                    seen.add(sku)
                    cards.append(product_card(normalize_product(doc)))

        return cards
