from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.database import Database

from app.config import Config
from app.models.product import normalize_product


def _oid(value: str | None) -> ObjectId | None:
    if not value:
        return None
    try:
        return ObjectId(value)
    except Exception:
        return None


def _strip_html(html: str, max_len: int = 4000) -> str:
    import re

    text = re.sub(r"<[^>]+>", " ", html or "")
    text = re.sub(r"\s+", " ", text).strip()
    return text[:max_len]


class MongoStore:
    """Accès MongoDB unifié — même base que NestJS (Taraji Store)."""

    def __init__(self, config: type[Config] = Config) -> None:
        self._config = config
        self._client = MongoClient(config.MONGODB_URI, serverSelectionTimeoutMS=8000)
        self._db: Database = self._client[config.MONGODB_DB]

    def ping(self) -> bool:
        self._client.admin.command("ping")
        return True

    @property
    def products(self) -> Collection:
        return self._db[self._config.MONGODB_COLLECTION]

    @property
    def orders(self) -> Collection:
        return self._db[self._config.ORDERS_COLLECTION]

    @property
    def wishlist(self) -> Collection:
        return self._db[self._config.WISHLIST_COLLECTION]

    @property
    def users(self) -> Collection:
        return self._db[self._config.USERS_COLLECTION]

    @property
    def promotions(self) -> Collection:
        return self._db[self._config.PROMOTIONS_COLLECTION]

    @property
    def client_feedback(self) -> Collection:
        return self._db[self._config.CLIENT_FEEDBACK_COLLECTION]

    @property
    def newsletter(self) -> Collection:
        return self._db[self._config.NEWSLETTER_COLLECTION]

    @property
    def cart_abandonment(self) -> Collection:
        return self._db[self._config.CART_ABANDONMENT_COLLECTION]

    @property
    def site_footer(self) -> Collection:
        return self._db[self._config.SITE_FOOTER_COLLECTION]

    @property
    def site_layout(self) -> Collection:
        return self._db[self._config.SITE_LAYOUT_COLLECTION]

    @property
    def product_collections(self) -> Collection:
        return self._db["product_collections"]

    @property
    def site_bestsellers(self) -> Collection:
        return self._db["site_bestsellers"]

    def find_collection_by_slug(self, slug: str) -> dict[str, Any] | None:
        needle = (slug or "").strip().lower()
        if not needle:
            return None
        doc = self.product_collections.find_one(
            {"slug": needle, "visible": {"$ne": False}}
        )
        if doc:
            return doc
        return self.product_collections.find_one(
            {"slug": {"$regex": re.escape(needle), "$options": "i"}, "visible": {"$ne": False}}
        )

    def list_bestseller_skus(self) -> list[str]:
        doc = self.site_bestsellers.find_one({"key": "default"})
        if not doc:
            doc = self.site_bestsellers.find_one(sort=[("updatedAt", -1)])
        skus = doc.get("skus") if doc else []
        return [str(s).strip() for s in (skus or []) if str(s).strip()]

    def list_products_filtered(
        self,
        *,
        max_price: float | None = None,
        min_price: float | None = None,
        main_category: str | None = None,
        sub_category: str | None = None,
        is_new: bool | None = None,
        is_featured: bool | None = None,
        skus: list[str] | None = None,
        limit: int = 20,
        sort_by_price_asc: bool = False,
    ) -> list[dict[str, Any]]:
        query: dict[str, Any] = {"visible": {"$ne": False}}
        if skus:
            query["sku"] = {"$in": skus}
        if main_category:
            query["mainCategory"] = main_category
        if sub_category:
            query["subCategory"] = sub_category
        if is_new is True:
            query["$or"] = [{"isNew": True}, {"isFeatured": True}]
        elif is_featured is True:
            query["isFeatured"] = True
        price_query: dict[str, Any] = {}
        if max_price is not None:
            price_query["$lte"] = float(max_price)
        if min_price is not None:
            price_query["$gte"] = float(min_price)
        if price_query:
            query["price"] = price_query

        sort_key = [("price", 1 if sort_by_price_asc else -1), ("soldCount", -1)]
        cursor = self.products.find(query).sort(sort_key).limit(limit)
        return [normalize_product(d) for d in cursor if d.get("sku")]

    # --- Produits ---

    def fetch_indexable_products(self) -> list[dict[str, Any]]:
        cursor = self.products.find(
            {
                "visible": {"$ne": False},
                "$or": [{"stock": {"$gt": 0}}, {"sizeStock.stock": {"$gt": 0}}],
            }
        )
        products = [normalize_product(doc) for doc in cursor]
        return [p for p in products if p.get("sku") and p.get("title")]

    def find_product_by_sku(self, sku: str) -> dict[str, Any] | None:
        doc = self.products.find_one({"sku": sku, "visible": {"$ne": False}})
        return normalize_product(doc) if doc else None

    def find_products_matching_color(self, color_en: str) -> list[dict[str, Any]]:
        from app.services.derja_normalizer import catalog_color_variants, product_matches_color

        variants = catalog_color_variants(color_en)
        if not variants:
            return []

        base_query: dict[str, Any] = {
            "visible": {"$ne": False},
            "colors": {"$exists": True, "$ne": []},
        }

        products: list[dict[str, Any]] = []
        pattern = "|".join(re.escape(v) for v in sorted(variants, key=len, reverse=True))
        try:
            cursor = self.products.find(
                {**base_query, "colors": {"$regex": pattern, "$options": "i"}}
            )
            products = [
                p
                for doc in cursor
                for p in [normalize_product(doc)]
                if p.get("sku") and p.get("title") and product_matches_color(p, color_en)
            ]
        except Exception:
            products = []

        if not products:
            try:
                cursor = self.products.find(base_query)
                products = [
                    p
                    for doc in cursor
                    for p in [normalize_product(doc)]
                    if p.get("sku")
                    and p.get("title")
                    and product_matches_color(p, color_en)
                ]
            except Exception:
                products = []

        return products

    def find_products_by_skus(self, skus: list[str]) -> list[dict[str, Any]]:
        if not skus:
            return []
        cursor = self.products.find(
            {"sku": {"$in": skus}, "visible": {"$ne": False}}
        )
        return [normalize_product(d) for d in cursor]

    # --- Commandes ---

    def find_order(
        self,
        *,
        order_number: str | None = None,
        email: str | None = None,
        user_id: str | None = None,
    ) -> dict[str, Any] | None:
        query: dict[str, Any] = {}
        if order_number:
            query["orderNumber"] = order_number.strip()
        elif email:
            query["email"] = email.strip().lower()
        elif user_id:
            oid = _oid(user_id)
            if oid:
                query["userId"] = oid
        else:
            return None

        doc = self.orders.find_one(query, sort=[("createdAt", -1)])
        return self._normalize_order(doc) if doc else None

    def list_user_orders(
        self,
        *,
        user_id: str | None = None,
        email: str | None = None,
        limit: int = 15,
    ) -> list[dict[str, Any]]:
        query: dict[str, Any] = {}
        if user_id:
            oid = _oid(user_id)
            if oid:
                query["userId"] = oid
        elif email:
            query["email"] = email.strip().lower()
        else:
            return []

        cursor = self.orders.find(query).sort("createdAt", -1).limit(limit)
        return [self._normalize_order(d) for d in cursor if d]

    @staticmethod
    def _normalize_order(doc: dict[str, Any]) -> dict[str, Any]:
        oid = doc.get("_id")
        uid = doc.get("userId")
        return {
            "orderNumber": doc.get("orderNumber", ""),
            "status": doc.get("status", "pending"),
            "email": doc.get("email", ""),
            "items": doc.get("items") or [],
            "subtotalTnd": float(doc.get("subtotalTnd") or 0),
            "couponCode": doc.get("couponCode"),
            "couponDiscountTnd": float(doc.get("couponDiscountTnd") or 0),
            "shippingFeeTnd": float(doc.get("shippingFeeTnd") or 0),
            "totalTnd": float(doc.get("totalTnd") or 0),
            "paymentMethod": doc.get("paymentMethod"),
            "onlineCheckoutTnd": doc.get("onlineCheckoutTnd"),
            "courierCashDueTnd": doc.get("courierCashDueTnd"),
            "deliveryFullName": doc.get("deliveryFullName"),
            "deliveryPhone": doc.get("deliveryPhone"),
            "deliveryAddressLine": doc.get("deliveryAddressLine"),
            "deliveryCity": doc.get("deliveryCity"),
            "note": doc.get("note"),
            "createdAt": doc.get("createdAt"),
            "updatedAt": doc.get("updatedAt"),
            "userId": str(uid) if uid else None,
            "id": str(oid) if oid else None,
        }

    # --- Wishlist / utilisateur ---

    def find_user(self, *, user_id: str | None = None, email: str | None = None) -> dict[str, Any] | None:
        query: dict[str, Any] = {}
        if user_id:
            oid = _oid(user_id)
            if oid:
                query["_id"] = oid
        elif email:
            query["email"] = email.strip().lower()
        else:
            return None
        doc = self.users.find_one(query, {"password": 0})
        if not doc:
            return None
        return {
            "id": str(doc["_id"]),
            "email": doc.get("email", ""),
            "firstName": doc.get("firstName", ""),
            "lastName": doc.get("lastName", ""),
            "phone": doc.get("phone", ""),
        }

    def list_wishlist_skus(self, user_id: str, limit: int = 30) -> list[str]:
        oid = _oid(user_id)
        if not oid:
            return []
        cursor = self.wishlist.find({"userId": oid}).sort("createdAt", -1).limit(limit)
        return [str(d.get("sku", "")) for d in cursor if d.get("sku")]

    # --- Promotions catalogue ---

    def list_active_promotions(self) -> list[dict[str, Any]]:
        now = datetime.now(timezone.utc)
        cursor = self.promotions.find({"active": {"$ne": False}})
        out: list[dict[str, Any]] = []
        for doc in cursor:
            starts = doc.get("startsAt")
            ends = doc.get("endsAt")
            if starts and isinstance(starts, datetime) and starts > now:
                continue
            if ends and isinstance(ends, datetime) and ends < now:
                continue
            out.append(
                {
                    "scope": doc.get("scope", "product"),
                    "sku": doc.get("sku"),
                    "subCategoryKey": doc.get("subCategoryKey"),
                    "collectionSlug": doc.get("collectionSlug"),
                    "label": doc.get("label", ""),
                    "percentOff": doc.get("percentOff"),
                    "fixedOff": doc.get("fixedOff"),
                    "startsAt": starts,
                    "endsAt": ends,
                }
            )
        return out

    def list_active_coupon_codes(self) -> list[dict[str, Any]]:
        doc = self.site_layout.find_one({"key": "default"})
        if not doc:
            return []
        codes = (doc.get("payload") or {}).get("promoCodes") or []
        active: list[dict[str, Any]] = []
        for c in codes:
            if c.get("active") is False:
                continue
            active.append(
                {
                    "code": str(c.get("code", "")).upper(),
                    "discountTnd": c.get("discountTnd"),
                    "discountPercent": c.get("discountPercent"),
                    "targetSkus": c.get("targetSkus") or [],
                    "targetMainCategories": c.get("targetMainCategories") or [],
                    "targetSubCategories": c.get("targetSubCategories") or [],
                }
            )
        return active

    def cart_goal_settings(self) -> dict[str, Any]:
        doc = self.site_layout.find_one({"key": "default"})
        payload = (doc or {}).get("payload") or {}
        return {
            "enabled": bool(payload.get("cartGoalEnabled")),
            "type": payload.get("cartGoalType"),
            "targetTnd": payload.get("cartGoalTargetTnd"),
            "rewardLabel": payload.get("cartGoalRewardLabel"),
            "rewardValue": payload.get("cartGoalRewardValue"),
        }

    # --- Support / légal ---

    def legal_knowledge_chunks(self) -> list[dict[str, str]]:
        doc = self.site_footer.find_one({"key": "default"})
        if not doc:
            return []
        payload = doc.get("payload") or {}
        chunks: list[dict[str, str]] = []
        mapping = {
            "cgv": ("Conditions générales", payload.get("legalCgvHtml", "")),
            "privacy": ("Confidentialité", payload.get("legalPrivacyHtml", "")),
            "livraison": ("Livraison", payload.get("legalLivraisonHtml", "")),
        }
        for key, (title, html) in mapping.items():
            text = _strip_html(html)
            if text:
                chunks.append({"id": key, "title": title, "text": text})
        contact = (
            f"Contact boutique : {payload.get('phone', '')} — {payload.get('email', '')}"
        ).strip()
        if contact.replace("—", "").strip():
            chunks.append({"id": "contact", "title": "Contact", "text": contact})
        return chunks

    def recent_feedback_snippets(self, limit: int = 8) -> list[str]:
        cursor = self.client_feedback.find().sort("createdAt", -1).limit(limit)
        return [
            f"{d.get('fullName', 'Client')}: {(d.get('message') or '')[:200]}"
            for d in cursor
            if d.get("message")
        ]

    def list_cart_abandonment_for_email(self, email: str, limit: int = 3) -> list[dict[str, Any]]:
        cursor = (
            self.cart_abandonment.find({"email": email.strip().lower()})
            .sort("createdAt", -1)
            .limit(limit)
        )
        return [
            {
                "reasons": d.get("reasons") or [],
                "otherText": d.get("otherText"),
                "subtotalTnd": d.get("subtotalTnd"),
                "itemTitles": d.get("itemTitles") or [],
                "step": d.get("step"),
            }
            for d in cursor
        ]

    # --- Marketing ---

    def list_newsletter_emails(self, limit: int = 500) -> list[str]:
        cursor = self.newsletter.find({"consent": {"$ne": False}}).limit(limit)
        return [str(d.get("email", "")).lower() for d in cursor if d.get("email")]

    def orders_with_sku_since(
        self, sku_prefix_or_category: str, months_ago: int = 6
    ) -> list[dict[str, Any]]:
        """Commandes contenant un SKU ou une catégorie (via lookup produit simplifié)."""
        from datetime import timedelta

        since = datetime.now(timezone.utc) - timedelta(days=months_ago * 30)
        cursor = self.orders.find({"createdAt": {"$gte": since}})
        results: list[dict[str, Any]] = []
        needle = sku_prefix_or_category.lower()
        for doc in cursor:
            items = doc.get("items") or []
            match = any(
                needle in (it.get("sku") or "").lower()
                or needle in (it.get("title") or "").lower()
                for it in items
            )
            if match:
                results.append(self._normalize_order(doc))
        return results[:200]

    def watch_products(self):
        pipeline = [
            {
                "$match": {
                    "operationType": {
                        "$in": ["insert", "update", "replace", "delete"],
                    }
                }
            }
        ]
        return self.products.watch(pipeline, full_document="updateLookup")
