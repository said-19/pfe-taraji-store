from __future__ import annotations

from collections import Counter
from typing import Any

from app.services.mongo_store import MongoStore


class PersonalizationService:
    def __init__(self, store: MongoStore | None = None) -> None:
        self._store = store or MongoStore()

    def build_user_profile(
        self,
        *,
        user_id: str | None = None,
        email: str | None = None,
    ) -> dict[str, Any] | None:
        user = self._store.find_user(user_id=user_id, email=email)
        uid = user_id or (user.get("id") if user else None)
        em = email or (user.get("email") if user else None)

        orders = self._store.list_user_orders(user_id=uid, email=em, limit=20)
        wishlist_skus: list[str] = []
        if uid:
            wishlist_skus = self._store.list_wishlist_skus(uid)

        if not orders and not wishlist_skus:
            return None

        category_counts: Counter[str] = Counter()
        purchased_skus: list[str] = []
        total_spent = 0.0

        for order in orders:
            total_spent += float(order.get("totalTnd") or 0)
            for item in order.get("items") or []:
                sku = item.get("sku")
                if sku:
                    purchased_skus.append(sku)
                    prod = self._store.find_product_by_sku(sku)
                    if prod:
                        category_counts[prod.get("mainCategory", "")] += int(
                            item.get("qty") or 1
                        )

        abandoned: list[dict[str, Any]] = []
        if em:
            abandoned = self._store.list_cart_abandonment_for_email(em)

        top_categories = [
            c for c, _ in category_counts.most_common(3) if c
        ]

        return {
            "user": user,
            "purchased_skus": purchased_skus[:30],
            "wishlist_skus": wishlist_skus,
            "top_categories": top_categories,
            "order_count": len(orders),
            "total_spent_tnd": round(total_spent, 2),
            "last_order_status": orders[0]["status"] if orders else None,
            "cart_abandonment": abandoned,
        }

    def profile_context_text(self, profile: dict[str, Any]) -> str:
        user = profile.get("user") or {}
        name = " ".join(
            filter(None, [user.get("firstName"), user.get("lastName")])
        ).strip() or "client fidèle"
        lines = [
            f"Profil: {name}",
            f"Commandes passées: {profile.get('order_count', 0)}",
            f"Total dépensé: {profile.get('total_spent_tnd')} TND",
            f"Catégories préférées: {', '.join(profile.get('top_categories') or []) or '—'}",
            f"Wishlist ({len(profile.get('wishlist_skus') or [])} articles): "
            + ", ".join((profile.get("wishlist_skus") or [])[:8]),
        ]
        if profile.get("cart_abandonment"):
            ab = profile["cart_abandonment"][0]
            lines.append(
                f"Panier abandonné récent: {ab.get('itemTitles', [])} "
                f"(raisons: {ab.get('reasons', [])})"
            )
        return "\n".join(lines)

    def recommendation_query_from_profile(self, profile: dict[str, Any]) -> str:
        cats = profile.get("top_categories") or []
        wish = profile.get("wishlist_skus") or []
        parts = ["articles Taraji Store recommandés pour ce client"]
        if cats:
            parts.append(f"univers {cats[0]}")
        if wish:
            prod = self._store.find_product_by_sku(wish[0])
            if prod:
                parts.append(f"proches de {prod.get('title')}")
        parts.append("nouveautés et best-sellers supporter")
        return " ".join(parts)
