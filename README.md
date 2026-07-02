# README du projet IA / Microservice (Flask)

## Nom du projet

**Taraji Store — Assistant e-commerce intelligent**

## Description du projet

Microservice Python **Flask** dédié à l’intelligence artificielle du site **Taraji Store**. Il se connecte à la **même base MongoDB** que le backend NestJS et expose une API REST pour la recherche sémantique, l’assistant conversationnel, les recommandations, le suivi de commandes et le marketing.

## Objectif du service

Centraliser les capacités IA du projet e-commerce :

- Comprendre les requêtes en **français**, **arabe** et **dialecte tunisien (derja)**
- Retrouver les produits pertinents via **RAG vectoriel** (FAISS + BM25 + rerank)
- Répondre aux questions clients (livraison, retours, promos, commandes)
- Personnaliser les recommandations selon l’historique utilisateur
- Alimenter le widget chat du frontend Next.js

## Fonctionnalités principales

| Module | Collections MongoDB | Description |
|--------|---------------------|-------------|
| **Recherche produit RAG** | `products` | Langage naturel → embeddings → FAISS + BM25 → réponse Ollama |
| **Recommandations** | `orders`, `wishlist_items`, `users` | Historique, wishlist, paniers abandonnés → cross/up-sell |
| **Promotions** | `promotions`, `site_layout` | Promos catalogue + codes panier |
| **Support client** | `site_footer`, `client_feedback` | Livraison, retours, paiement, CGV (RAG politiques) |
| **Suivi commande** | `orders` | Statut, livraison, paiement par référence / e-mail |
| **Comparaison** | `products` | Compare 2 articles (SKU ou recherche sémantique) |
| **Marketing** | `orders`, `newsletter_subscribers` | Campagnes ciblées (ex. réachat sneakers) |
| **Derja tunisien** | — | Normalisation `derja_fr.json` avant RAG |

## Technologies utilisées

| Catégorie | Stack |
|-----------|--------|
| Framework | Flask 3, Flask-CORS |
| Base de données | MongoDB (PyMongo) |
| Embeddings | sentence-transformers (multilingue) |
| Index vectoriel | FAISS |
| Recherche hybride | BM25 (rank-bm25) + cross-encoder rerank |
| LLM | Ollama (Mistral) |
| ML | PyTorch, transformers, LangChain |
| Validation | Pydantic |
| Serveur prod | Gunicorn |

## Architecture du projet

```
Next.js (:3000)
    └── /api/ia/* ──► Flask (:5001) ──► MongoDB
                           │
                           ├── Intent router (produit / promo / commande / support…)
                           ├── FAISS + BM25 + rerank (products)
                           ├── Normalisation derja → français
                           └── Ollama (Mistral)

NestJS (:3001)
    └── /ai/* ──► Flask (:5001)   (proxy avec JWT utilisateur)
```

## Structure des dossiers

```
flask/
├── app/
│   ├── api/
│   │   ├── routes.py       # Endpoints REST
│   │   └── schemas.py      # Validation requêtes
│   ├── services/
│   │   ├── assistant_service.py
│   │   ├── search_service.py
│   │   ├── recommend_service.py
│   │   ├── intent_router.py
│   │   └── indexer.py      # Construction index FAISS
│   ├── pipeline/           # Pipeline RAG
│   ├── training/           # Fine-tuning embeddings
│   ├── data/
│   │   └── derja_fr.json   # Dictionnaire derja → français
│   ├── prompts/            # Prompts Ollama
│   ├── config.py
│   └── factory.py
├── data/
│   └── models/             # Embeddings fine-tunés + index FAISS
├── scripts/
│   └── train_embeddings.py
├── checkpoints/
├── requirements.txt
├── run.py                  # Point d'entrée dev
├── .env.example
└── README.md
```

## Prérequis

- **Python** 3.11+
- **MongoDB** (même instance que le backend NestJS)
- **Ollama** installé localement : `ollama pull mistral`
- Environnement virtuel Python (`.venv`)
- *(Recommandé)* GPU pour l’entraînement embeddings (CPU suffit pour l’inférence)

## Installation

```bash
cd flask
python -m venv .venv

# Windows
.venv\Scripts\activate

# Linux / macOS
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

## Configuration des variables d'environnement (.env)

Copier `.env.example` vers `.env` :

| Variable | Description |
|----------|-------------|
| `FLASK_PORT` | Port du serveur (défaut `5001`) |
| `FLASK_DEBUG` | Mode debug Flask |
| `MONGODB_URI` | URI MongoDB (alignée sur `backend/.env`) |
| `MONGODB_*_COLLECTION` | Noms des collections MongoDB |
| `CORS_ORIGINS` | Origines autorisées (frontend + backend) |
| `OLLAMA_BASE_URL` | URL Ollama (défaut `http://127.0.0.1:11434`) |
| `OLLAMA_MODEL` | Modèle LLM (défaut `mistral`) |
| `EMBEDDING_MODEL` | Modèle embeddings HuggingFace |
| `FINETUNED_EMBEDDING_PATH` | Chemin embeddings fine-tunés Taraji |
| `USE_RERANKER` | Activer le rerank cross-encoder |
| `CHAT_STRICT_CATALOG` | Ne renvoyer que des produits du catalogue |
| `WATCH_MONGODB` | Réindex auto via change stream |
| `NEST_BACKEND_URL` | URL NestJS (callbacks optionnels) |

## Installation des dépendances (requirements.txt)

```bash
pip install -r requirements.txt
```

Dépendances principales : `flask`, `pymongo`, `sentence-transformers`, `faiss-cpu`, `torch`, `transformers`, `langchain`, `rank-bm25`, `gunicorn`.

## Lancement du serveur

```bash
# Développement
python run.py

# Production (Gunicorn)
gunicorn -w 2 -b 0.0.0.0:5001 "app.factory:create_app()"
```

Service disponible sur **http://127.0.0.1:5001**.

Au premier démarrage, l’index FAISS est construit automatiquement depuis MongoDB (peut prendre quelques minutes).

## Documentation des endpoints API

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/` | Liste des endpoints disponibles |
| `GET` | `/health` | Santé (MongoDB, FAISS, Ollama) |
| `POST` | `/chat` | Assistant principal (multi-intentions) |
| `POST` | `/order/track` | Suivi commande |
| `POST` | `/marketing/campaign` | Brouillon campagne e-mail / notif |
| `GET` | `/promotions` | Promos + codes actifs |
| `POST` | `/recommend` | Recommandations (`personalized: true` + `userId`) |
| `POST` | `/search` | Recherche sémantique |
| `POST` | `/reindex` | Reconstruction index FAISS |
| `POST` | `/train` | Fine-tuning embeddings (long, async) |

### Intégration frontend / NestJS

- **Next.js** : proxy `/api/ia/*` → Flask
- **NestJS** : proxy `/ai/*` → Flask, enrichit `userId` / `email` depuis le JWT

Le widget chat envoie le JWT ; Flask reçoit le contexte session sans champs manuels.

## Exemples de requêtes/réponses

### Chat (assistant complet)

**Requête :**

```bash
curl -X POST http://127.0.0.1:5001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Je cherche une chaussure blanche pour sport moins de 200 DT",
    "userId": "664a1b2c3d4e5f678901234",
    "email": "client@example.com"
  }'
```

**Réponse (extrait) :**

```json
{
  "intent": "product_search",
  "mode": "rag",
  "reply": "Voici des chaussures de sport blanches dans votre budget…",
  "products": [
    { "sku": "…", "title": "…", "price": 189, "image": "/assets/product-images/…" }
  ]
}
```

**Intentions détectées automatiquement :**

- Produit : *« sac élégant noir pour travail »* → RAG vectoriel
- Promo : *« Quelles sont les meilleures promos aujourd’hui ? »*
- Commande : *« Où est ma commande 664abc… ? »*
- Support : *« Politique de retour »*, *« Délais livraison »*
- Personnalisé : *« Recommande-moi selon mes achats »* (avec `userId`)

### Suivi commande

**Requête :**

```bash
curl -X POST http://127.0.0.1:5001/order/track \
  -H "Content-Type: application/json" \
  -d '{
    "orderNumber": "664f1a2b3c4d5e6f78901234",
    "email": "client@example.com"
  }'
```

**Réponse (extrait) :**

```json
{
  "found": true,
  "orderNumber": "664f1a2b3c4d5e6f78901234",
  "status": "shipped",
  "reply": "Votre commande a été expédiée le …"
}
```

### Recherche sémantique

**Requête :**

```bash
curl -X POST http://127.0.0.1:5001/search \
  -H "Content-Type: application/json" \
  -d '{ "query": "maillot ess 2024 rouge", "limit": 10 }'
```

### Recommandations personnalisées

**Requête :**

```bash
curl -X POST http://127.0.0.1:5001/recommend \
  -H "Content-Type: application/json" \
  -d '{
    "personalized": true,
    "userId": "664a1b2c3d4e5f678901234",
    "query": "Articles adaptés à mon profil",
    "limit": 8
  }'
```

### Santé du service

**Requête :**

```bash
curl http://127.0.0.1:5001/health
```

**Réponse :**

```json
{
  "status": "ok",
  "service": "taraji-ecommerce-assistant",
  "mongodb": true,
  "faiss_indexed": 1247,
  "ollama": true,
  "last_index_at": "2026-06-12T14:30:00Z"
}
```

### Réindexation FAISS

```bash
curl -X POST http://127.0.0.1:5001/reindex \
  -H "Content-Type: application/json" \
  -d '{ "force": true }'
```

### Entraînement embeddings (derja)

```bash
python scripts/train_embeddings.py --epochs 3
```
