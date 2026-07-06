from __future__ import annotations

from typing import Any

from app.models.product import product_card
from app.services.mongo_store import MongoStore
from app.services.promotion_service import PromotionService
from app.services.query_processor import ParsedQuery


class CatalogListService:
    """Liste catalogue structurée : budget, bannières (promo, nouveautés, bestsellers, collection)."""

    def __init__(self, store: MongoStore | None = None) -> None:
        self._store = store or MongoStore()
        self._promos = PromotionService(self._store)

    def list_for_query(
        self, parsed: ParsedQuery, *, limit: int = 5
    ) -> list[tuple[dict[str, Any], float]]:
        showcase = parsed.showcase
        if showcase == "promo":
            return self._from_promos(parsed, limit=limit)
        if showcase == "nouveautes":
            return self._score_products(
                self._store.list_products_filtered(
                    max_price=parsed.max_price,
                    main_category=parsed.main_category,
                    sub_category=parsed.sub_category,
                    is_new=True,
                    limit=limit * 3,
                ),
                limit,
            )
        if showcase == "bestsellers":
            return self._from_bestsellers(parsed, limit=limit)
        if showcase == "collection":
            return self._from_collection(parsed, limit=limit)
        if parsed.max_price is not None:
            return self._score_products(
                self._store.list_products_filtered(
                    max_price=parsed.max_price,
                    main_category=parsed.main_category,
                    sub_category=parsed.sub_category,
                    limit=limit * 2,
                    sort_by_price_asc=True,
                ),
                limit,
            )
        if parsed.main_category or parsed.sub_category:
            return self._score_products(
                self._store.list_products_filtered(
                    max_price=parsed.max_price,
                    main_category=parsed.main_category,
                    sub_category=parsed.sub_category,
                    limit=limit * 2,
                ),
                limit,
            )
        return []

    def _score_products(
        self, products: list[dict[str, Any]], limit: int
    ) -> list[tuple[dict[str, Any], float]]:
        out: list[tuple[dict[str, Any], float]] = []
        for i, meta in enumerate(products[:limit]):
            score = max(0.5, 0.95 - i * 0.05)
            out.append((meta, score))
        return out

    def _filter_price(
        self, products: list[dict[str, Any]], parsed: ParsedQuery
    ) -> list[dict[str, Any]]:
        if parsed.max_price is None:
            return products
        cap = float(parsed.max_price)
        return [p for p in products if float(p.get("price") or 0) <= cap]

    def _from_promos(
        self, parsed: ParsedQuery, *, limit: int
    ) -> list[tuple[dict[str, Any], float]]:
        skus: list[str] = []
        subs: set[str] = set()
        coll_slugs: set[str] = set()

        for promo in self._store.list_active_promotions():
            sku = str(promo.get("sku") or "").strip()
            if sku:
                skus.append(sku)
            scope = str(promo.get("scope") or "")
            if scope == "subcategory" and promo.get("subCategoryKey"):
                subs.add(str(promo["subCategoryKey"]))
            if scope == "collection" and promo.get("collectionSlug"):
                coll_slugs.add(str(promo["collectionSlug"]))

        products: list[dict[str, Any]] = []
        if skus:
            products.extend(self._store.find_products_by_skus(skus))

        for sub in subs:
            products.extend(
                self._store.list_products_filtered(
                    sub_category=sub, max_price=parsed.max_price, limit=limit * 2
                )
            )

        for slug in coll_slugs:
            coll = self._store.find_collection_by_slug(slug)
            if coll:
                products.extend(
                    self._store.find_products_by_skus(list(coll.get("skus") or []))
                )

        if not products:
            cards = self._promos.promoted_product_cards()
            products = [
                {
                    "sku": c.get("sku"),
                    "title": c.get("title"),
                    "pathSlug": c.get("pathSlug"),
                    "price": c.get("price"),
                    "currency": c.get("currency", "TND"),
                    "mainCategory": c.get("mainCategory"),
                    "subCategory": c.get("subCategory"),
                    "imageUrl": c.get("imageUrl"),
                    "colors": c.get("colors") or [],
                    "tags": c.get("tags") or [],
                }
                for c in cards
            ]

        dedup: dict[str, dict[str, Any]] = {}
        for p in products:
            sku = str(p.get("sku") or "").strip()
            if sku:
                dedup[sku] = p
        filtered = self._filter_price(list(dedup.values()), parsed)
        return self._score_products(filtered, limit)

    def _from_bestsellers(
        self, parsed: ParsedQuery, *, limit: int
    ) -> list[tuple[dict[str, Any], float]]:
        skus = self._store.list_bestseller_skus()
        if skus:
            products = self._filter_price(
                self._store.find_products_by_skus(skus), parsed
            )
            order = {sku: i for i, sku in enumerate(skus)}
            products.sort(key=lambda p: order.get(str(p.get("sku")), 999))
            return self._score_products(products, limit)

        products = self._store.list_products_filtered(
            max_price=parsed.max_price,
            main_category=parsed.main_category,
            limit=limit * 2,
        )
        products.sort(
            key=lambda p: (
                int(p.get("soldCount") or 0),
                int(p.get("viewCount") or 0),
            ),
            reverse=True,
        )
        return self._score_products(products, limit)

    def _from_collection(
        self, parsed: ParsedQuery, *, limit: int
    ) -> list[tuple[dict[str, Any], float]]:
        slug = parsed.collection_slug
        coll = self._store.find_collection_by_slug(slug) if slug else None
        if not coll:
            needle = (parsed.original or "").lower()
            for doc in self._store.product_collections.find({"visible": {"$ne": False}}):
                name = str(doc.get("name") or "").lower()
                s = str(doc.get("slug") or "").lower()
                if (slug and slug in s) or (name and name in needle):
                    coll = doc
                    break
        if not coll:
            return []
        skus = [str(s).strip() for s in (coll.get("skus") or []) if str(s).strip()]
        products = self._filter_price(self._store.find_products_by_skus(skus), parsed)
        return self._score_products(products, limit)

    def build_chat_result(
        self,
        hits: list[tuple[dict[str, Any], float]],
        parsed: ParsedQuery,
        *,
        mode: str,
    ) -> dict[str, Any]:
        products = [product_card(meta, score=score) for meta, score in hits]
        label = parsed.showcase or "catalog"
        if parsed.max_price is not None:
            label = f"{label}_budget_{int(parsed.max_price)}"
        reply = ""
        if not products:
            if parsed.max_price is not None:
                reply = (
                    f"Aucun article trouvé dans ce rayon avec un budget de "
                    f"{int(parsed.max_price)} TND. Essayez un budget plus élevé."
                )
            elif parsed.showcase == "promo":
                reply = "Aucun produit en promotion ne correspond pour le moment."
            elif parsed.showcase == "nouveautes":
                reply = "Aucune nouveauté disponible pour le moment."
            elif parsed.showcase == "bestsellers":
                reply = "Le classement meilleures ventes est vide pour le moment."
            elif parsed.showcase == "collection":
                reply = "Cette collection ne contient pas de produits visibles."
            else:
                reply = "Aucun produit ne correspond à ces critères."

        return {
            "reply": reply,
            "intro": "",
            "intent": "product_search",
            "mode": mode,
            "products": products,
            "sources": [
                {
                    "sku": meta.get("sku"),
                    "score": round(score, 4),
                    "title": meta.get("title"),
                }
                for meta, score in hits
            ],
            "detected_category": parsed.main_category,
            "detected_sub_category": parsed.sub_category,
            "showcase": parsed.showcase,
            "max_price": parsed.max_price,
            "collection_slug": parsed.collection_slug,
        }
