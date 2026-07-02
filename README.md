# README du projet Backend (NestJS)

## Nom du projet

**Taraji Store — Backend API**

## Description du projet

API REST du site e-commerce **Taraji Store**, développée avec **NestJS** et **MongoDB**. Elle gère l’authentification, le catalogue produits, le panier et les commandes, le CMS (mise en page, footer, legal), l’administration, les événements match, les uploads d’images statiques et le proxy vers le microservice IA Flask.

## Fonctionnalités principales

- **Authentification** : inscription, connexion, JWT, OAuth Google, réinitialisation mot de passe
- **Catalogue** : produits, collections, catégories, stocks, images (`/assets/`)
- **Commerce** : panier, commandes, wishlist, codes promo, paniers abandonnés
- **CMS public** : layout accueil, footer, pages légales, bestsellers, newsletter, feedback
- **Administration** : dashboard, gestion produits/commandes/utilisateurs/promos/notifications
- **Événements match** : campagnes et classements publics
- **Intégrations** : microservice IA Flask (`/ai/*`), webhooks n8n, e-mails SMTP, SMS Twilio (optionnel)
- **Sécurité** : rate limiting, validation DTO, guards JWT + rôles admin

## Technologies utilisées

| Catégorie | Stack |
|-----------|--------|
| Framework | NestJS 11, TypeScript |
| Base de données | MongoDB (Mongoose) |
| Auth | Passport (local, JWT, Google OAuth) |
| Validation | class-validator, class-transformer |
| Fichiers statiques | @nestjs/serve-static |
| Tests | Jest, Supertest |
| Exécution | ts-node (sans dossier `dist/`) |

## Architecture du projet

```
Frontend (Next.js :3000)
        │
        ├── /api/* ──► proxy Next ──► NestJS (:3001)
        │
        └── /assets/* ──► rewrite Next ──► NestJS /assets/

NestJS (:3001)
        │
        ├── MongoDB (catalogue, users, orders, CMS…)
        ├── assets/ (images produits & uploads)
        ├── /ai/* ──► Flask (:5001)
        └── n8n webhooks (publication produits)
```

Organisation **modulaire NestJS** : un module par domaine (`auth`, `products`, `commerce`, `cms`, `admin`, `ai`, `match-events`, `n8n`).

## Structure des dossiers

```
backend/
├── src/
│   ├── admin/          # Routes admin (produits, commandes, promos…)
│   ├── ai/             # Proxy vers le microservice Flask
│   ├── auth/           # Authentification & JWT
│   ├── cms/            # Site public (layout, footer, legal)
│   ├── commerce/       # Commandes, wishlist, panier
│   ├── config/         # Chargement .env, variables requises
│   ├── health/         # Santé API + dépendances
│   ├── mail/           # Envoi e-mails (SMTP)
│   ├── match-events/   # Événements match (public)
│   ├── n8n/            # Webhooks n8n
│   ├── products/       # Catalogue & collections
│   ├── users/          # Schémas utilisateurs
│   ├── app.module.ts
│   └── main.ts
├── assets/
│   ├── product-images/ # Images catalogue
│   └── uploads/        # Uploads CMS (home, collections, boutiques…)
├── scripts/
│   ├── seed-admin.ts   # Création compte admin
│   └── inject-color-variations.mjs
├── test/               # Tests e2e
├── .env.example
└── package.json
```

> **Docker Compose** : fichier à la racine du monorepo (`../docker-compose.yml`).

## Prérequis

- **Node.js** 20+ (recommandé 22+)
- **npm**
- **MongoDB** 6+ (local via Docker ou instance distante)
- *(Optionnel)* Compte Google Cloud pour OAuth
- *(Optionnel)* Compte Gmail (mot de passe d’application SMTP)
- *(Optionnel)* Instance **Flask** sur le port 5001 pour l’assistant IA

## Installation

```bash
cd backend
npm install
cp .env.example .env
# Éditer .env (MongoDB, JWT, SMTP…)
npm run mongo:up          # MongoDB via Docker
npm run start:dev         # API sur http://127.0.0.1:3001
```

Compte admin au premier démarrage (si absent) ou manuellement :

```bash
npm run seed:admin
```

## Configuration des variables d'environnement (.env)

Copier `.env.example` vers `.env` :

| Variable | Description |
|----------|-------------|
| `PORT` | Port de l’API (défaut `3001`) |
| `MONGODB_URI` | URI MongoDB |
| `JWT_SECRET` | Secret de signature JWT |
| `JWT_EXPIRES_IN` | Durée de validité du token |
| `API_PUBLIC_URL` | URL publique de l’API (e-mails) |
| `FRONTEND_URL` | URL du frontend (CORS, redirects OAuth) |
| `SMTP_*` | Configuration e-mail (Gmail, etc.) |
| `GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL` | OAuth Google |
| `SEED_ADMIN_EMAIL/PASSWORD` | Compte admin initial |
| `TWILIO_*` | SMS notifications commande (optionnel) |
| `AI_SERVICE_URL` | URL du microservice Flask |
| `N8N_PRODUCT_WEBHOOK_URL/SECRET` | Webhook n8n publication produit |
| `PUBLIC_SITE_URL` | URL publique du site (liens réseaux sociaux) |

## Migrations de base de données

MongoDB ne utilise pas de migrations SQL classiques dans ce projet. Les schémas Mongoose sont appliqués à l’exécution.

- **Données initiales** : import catalogue via scripts internes / seed admin
- **Compte admin** : `npm run seed:admin`
- **MongoDB local** : `npm run mongo:up` (Compose racine : MongoDB seul)
- **Stack complète** (backend + frontend + flask) : `npm run stack:up` depuis `backend/`, ou `docker compose --profile app up -d --build` à la racine du monorepo

## Commandes disponibles

| Commande | Description |
|----------|-------------|
| `npm run start` | Démarre l’API |
| `npm run start:dev` | Mode développement avec rechargement auto |
| `npm run start:debug` | Mode debug (inspect + watch) |
| `npm run start:prod` | Démarre en production (ts-node) |
| `npm run build` | Vérification TypeScript (`tsc --noEmit`) |
| `npm run lint` | ESLint + correction auto |
| `npm run format` | Prettier |
| `npm run test` | Tests unitaires |
| `npm run test:e2e` | Tests end-to-end |
| `npm run test:cov` | Couverture de tests |
| `npm run mongo:up` | Démarre MongoDB (`../docker-compose.yml`) |
| `npm run mongo:down` | Arrête le conteneur MongoDB |
| `npm run stack:up` | Stack complète (build + démarrage) |
| `npm run stack:down` | Arrête la stack complète |
| `npm run seed:admin` | Crée / met à jour le compte admin |

## Documentation API (Postman)

Aucune collection Postman n’est versionnée dans le dépôt. Pour tester l’API :

1. Importer une collection vierge dans **Postman**
2. Définir une variable `baseUrl` = `http://127.0.0.1:3001`
3. Pour les routes protégées : header `Authorization: Bearer <token>` (obtenu via `POST /auth/login`)

### Endpoints principaux

#### Santé

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| `GET` | `/health` | Non | État de l’API et MongoDB |

#### Authentification (`/auth`)

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| `POST` | `/auth/register` | Non | Inscription |
| `POST` | `/auth/login` | Non | Connexion → JWT |
| `GET` | `/auth/me` | JWT | Profil connecté |
| `PATCH` | `/auth/me` | JWT | Mise à jour profil |
| `POST` | `/auth/logout` | JWT | Déconnexion |
| `GET` | `/auth/google` | Non | OAuth Google |
| `GET` | `/auth/google/callback` | Non | Callback OAuth |
| `POST` | `/auth/forgot-password` | Non | Demande reset mot de passe |
| `POST` | `/auth/reset-password` | Non | Réinitialisation mot de passe |

#### Catalogue (`/products`, `/collections`)

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| `GET` | `/products` | Non | Liste produits |
| `GET` | `/products/menu` | Non | Menu navigation |
| `GET` | `/products/by-path/:pathSlug` | Non | Produit par slug |
| `POST` | `/products/stock-snapshot` | Non | Stocks par SKU |
| `GET` | `/collections/:slug` | Non | Collection publique |

#### Site public (`/site`)

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| `GET` | `/site/layout` | Non | Mise en page accueil |
| `GET` | `/site/footer` | Non | Footer |
| `GET` | `/site/legal` | Non | Pages légales |
| `GET` | `/site/bestsellers` | Non | Meilleures ventes |
| `GET` | `/site/collections` | Non | Collections publiques |
| `POST` | `/site/validate-coupon` | Non | Validation code promo |
| `POST` | `/site/newsletter` | Non | Inscription newsletter |
| `POST` | `/site/feedback` | Non | Avis client |

#### Commerce (`/orders`, `/wishlist`, `/me`)

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| `POST` | `/orders` | JWT | Créer une commande |
| `GET` | `/orders` | JWT | Mes commandes |
| `GET` | `/orders/:orderNumber` | JWT | Détail commande |
| `GET` | `/wishlist` | JWT | Liste de souhaits |
| `POST` | `/wishlist` | JWT | Ajouter à la wishlist |

#### IA (`/ai`) — proxy Flask

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| `GET` | `/ai/health` | Non | Santé microservice IA |
| `POST` | `/ai/chat` | JWT optionnel | Assistant conversationnel |
| `POST` | `/ai/search` | Non | Recherche sémantique |
| `POST` | `/ai/recommend` | JWT optionnel | Recommandations |
| `POST` | `/ai/order/track` | JWT optionnel | Suivi commande |
| `GET` | `/ai/promotions` | Non | Promotions actives |

#### Administration (`/admin/*`)

Routes réservées au rôle **ADMIN** : produits, collections, commandes, utilisateurs, promos, stocks, layout site, newsletter, feedback, notifications, dashboard, uploads (`/admin/upload/image/*`).

#### Fichiers statiques

| Route | Description |
|-------|-------------|
| `GET /assets/product-images/*` | Images produits |
| `GET /assets/uploads/*` | Images CMS uploadées |
