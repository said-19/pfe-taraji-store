from __future__ import annotations

import logging
import threading

from flask import Flask

from app.config import Config
from app.services.indexer import ProductIndexer
from app.services.mongo_client import ProductRepository

logger = logging.getLogger(__name__)


def start_change_watcher(app: Flask) -> None:
    """Écoute les changements MongoDB et déclenche une réindexation (debounced)."""

    def _watch_loop():
        config = Config
        repo = ProductRepository(config)
        try:
            repo.ping()
        except Exception as exc:
            logger.warning("Change stream désactivé (MongoDB inaccessible): %s", exc)
            return

        logger.info("Change stream MongoDB actif sur collection products")
        try:
            for change in repo.watch_changes():
                op = change.get("operationType")
                logger.debug("Changement produit détecté: %s", op)
                indexer: ProductIndexer = app.config["INDEXER"]
                indexer.schedule_reindex()
        except Exception as exc:
            logger.error("Change stream interrompu: %s", exc)

    thread = threading.Thread(target=_watch_loop, daemon=True, name="mongo-change-watcher")
    thread.start()
