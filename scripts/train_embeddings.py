"""CLI : python scripts/train_embeddings.py [--epochs 3]"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import Config
from app.training.train_runner import run_training


def main() -> None:
    parser = argparse.ArgumentParser(description="Entraîner embeddings Taraji Store")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--output", type=str, default=str(Config.FINETUNED_EMBEDDING_PATH))
    args = parser.parse_args()
    result = run_training(args.epochs, args.batch_size, Path(args.output))
    print(result)


if __name__ == "__main__":
    main()
