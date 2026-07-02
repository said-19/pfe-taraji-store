"""CLI : python scripts/reindex.py [--force]"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import Config
from app.services.indexer import ProductIndexer


def main() -> None:
    parser = argparse.ArgumentParser(description="Réindexer le catalogue FAISS")
    parser.add_argument("--force", action="store_true", default=True)
    args = parser.parse_args()
    indexer = ProductIndexer(Config)
    result = indexer.build_index(force=args.force)
    print(result)


if __name__ == "__main__":
    main()
