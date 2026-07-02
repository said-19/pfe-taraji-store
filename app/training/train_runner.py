from __future__ import annotations

from pathlib import Path

from sentence_transformers import InputExample, SentenceTransformer, losses
from torch.utils.data import DataLoader

from app.config import Config
from app.services.embedder import get_embedding_model
from app.services.indexer import ProductIndexer
from app.training.pair_generator import build_training_pairs, load_catalog_products


def run_training(
    epochs: int = 3,
    batch_size: int = 16,
    output_dir: Path | None = None,
    reindex: bool = True,
) -> dict:
    output = output_dir or Path(Config.FINETUNED_EMBEDDING_PATH)
    products = load_catalog_products()
    if not products:
        return {"status": "error", "message": "Aucun produit dans le catalogue."}

    pairs = build_training_pairs(products)
    model = SentenceTransformer(Config.EMBEDDING_MODEL)
    examples = [InputExample(texts=[q, d]) for q, d in pairs]
    loader = DataLoader(examples, shuffle=True, batch_size=batch_size)
    loss = losses.MultipleNegativesRankingLoss(model)
    warmup = max(int(len(loader) * epochs * 0.1), 10)

    output.mkdir(parents=True, exist_ok=True)
    model.fit(
        train_objectives=[(loader, loss)],
        epochs=epochs,
        warmup_steps=warmup,
        output_path=str(output),
        show_progress_bar=True,
    )

    result: dict = {
        "status": "ok",
        "products": len(products),
        "pairs": len(pairs),
        "model_path": str(output),
    }

    if reindex:
        get_embedding_model.cache_clear()
        indexer = ProductIndexer(Config)
        indexer.reload_embedding_model()
        result["index"] = indexer.build_index(force=True)

    return result
