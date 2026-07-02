import logging

from flask import Flask
from flask_cors import CORS

from app.config import Config
from app.api.routes import api_bp
from app.services.change_watcher import start_change_watcher
from app.services.derja_normalizer import reload_dictionary
from app.services.indexer import ProductIndexer

logger = logging.getLogger(__name__)


def create_app(config: type[Config] = Config) -> Flask:
    logging.basicConfig(
        level=logging.DEBUG if config.DEBUG else logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    app = Flask(__name__)
    app.config.from_object(config)
    CORS(app, origins=config.CORS_ORIGINS, supports_credentials=True)

    app.config["INDEXER"] = ProductIndexer(config)
    reload_dictionary()
    app.register_blueprint(api_bp)

    @app.before_request
    def _ensure_index_once():
        if app.config.get("INDEX_BOOTSTRAPPED"):
            return
        app.config["INDEX_BOOTSTRAPPED"] = True
        indexer: ProductIndexer = app.config["INDEXER"]
        if not indexer.vector_store.is_ready:
            try:
                indexer.build_index(force=False)
            except Exception as exc:
                logger.warning("Index initial non chargé: %s", exc)

    if config.WATCH_MONGODB:
        start_change_watcher(app)

    return app
