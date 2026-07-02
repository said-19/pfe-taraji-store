from __future__ import annotations

from typing import Any, Iterator

from app.config import Config
from app.services.mongo_store import MongoStore


class ProductRepository:
    """Rétrocompatibilité indexeur / recommandations."""

    def __init__(self, config: type[Config] = Config) -> None:
        self._store = MongoStore(config)

    @property
    def collection(self):
        return self._store.products

    def ping(self) -> bool:
        return self._store.ping()

    def fetch_indexable_products(self) -> list[dict[str, Any]]:
        return self._store.fetch_indexable_products()

    def find_by_sku(self, sku: str) -> dict[str, Any] | None:
        return self._store.find_product_by_sku(sku)

    def watch_changes(self) -> Iterator[dict[str, Any]]:
        return self._store.watch_products()
