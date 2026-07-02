from app.services.indexer import ProductIndexer
from app.services.rag_service import RagChatService
from app.config import Config


def run_chat(message: str) -> dict:
    indexer = ProductIndexer(Config)
    service = RagChatService(indexer, Config)
    return service.chat(message)
