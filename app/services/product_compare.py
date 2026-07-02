from __future__ import annotations

from typing import Any

from app.models.product import product_card
from app.services.mongo_store import MongoStore
from app.services.retrieval import RetrievalService
from app.services.indexer import ProductIndexer
from app.config import Config


class ProductCompareService:
    def __init__(
        self,
        indexer: ProductIndexer,
        store: MongoStore | None = None,
        config: type[Config] = Config,
    ) -> None:
        self._store = store or MongoStore(config)
        self._retrieval = RetrievalService(indexer, config)

    def compare(
        self,
        message: str,
        *,
        skus: list[str] | None = None,
        limit: int = 2,
    ) -> dict[str, Any]:
        products: list[dict[str, Any]] = []

        if skus:
            products = self._store.find_products_by_skus(skus[:4])

        if len(products) < 2:
            hits, _, _ = self._retrieval.retrieve(message, top_k=limit + 2)
            for meta, score in hits:
                if meta.get("sku") not in {p.get("sku") for p in products}:
                    products.append({**meta, "_score": score})
                if len(products) >= limit:
                    break

        products = products[:limit]
        if len(products) < 2:
            return {
                "products": [product_card(p) for p in products],
                "context": "",
                "count": len(products),
            }

        lines: list[str] = []
        for p in products:
            lines.append(
                f"### {p.get('title')} ({p.get('sku')})\n"
                f"Prix: {p.get('price')} {p.get('currency', 'TND')}\n"
                f"Catégorie: {p.get('mainCategory')} / {p.get('subCategory')}\n"
                f"Couleurs: {', '.join(p.get('colors') or [])}\n"
                f"Tailles: {', '.join(p.get('sizes') or [])}\n"
                f"Stock: {p.get('stock')}\n"
                f"Description: {(p.get('description') or '')[:400]}"
            )

        return {
            "products": [product_card(p, score=p.get("_score")) for p in products],
            "context": "\n\n".join(lines),
            "count": len(products),
        }
