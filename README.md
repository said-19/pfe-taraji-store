# README du projet Frontend (Next.js)

## Nom du projet

**Taraji Store — Frontend**

## Description du projet

Interface web du site e-commerce **Taraji Store**, développée avec **Next.js 16** (App Router) et **React 19**. Elle propose la boutique en ligne (catalogue, fiche produit, panier, commande), l’espace client, l’administration et le widget d’assistant IA.

Tous les appels API passent par le frontend : `/api/*` est proxifié vers NestJS, `/assets/*` vers les fichiers statiques du backend, `/api/ia/*` vers le microservice Flask.

## Fonctionnalités principales

- **Boutique** : accueil, catalogue, collections, fiches produit, maillots personnalisables
- **Commerce** : panier, tunnel de commande, liste de souhaits, historique commandes
- **Compte client** : profil, notifications, authentification (login, register, OAuth Google)
- **Pages légales** : CGV, livraison, confidentialité
- **Événements match** : pages événements et classements
- **Administration** : gestion produits, commandes, promos, CMS, utilisateurs, newsletter
- **Assistant IA** : chat intégré (proxy `/api/ia/*` → Flask)
- **SSR** : rendu serveur pour le SEO et les données CMS

## Technologies utilisées

| Catégorie | Stack |
|-----------|--------|
| Framework | Next.js 16 (App Router) |
| UI | React 19, Tailwind CSS 4 |
| Langage | TypeScript 5 |
| Lint | ESLint 9, eslint-config-next |
| Proxy | Rewrites Next.js + routes API internes |

## Architecture du projet

```
Navigateur
    │
    ├── Pages React (SSR / CSR)
    │
    ├── /api/* ──────────► NestJS (:3001)
    ├── /assets/* ───────► NestJS (:3001) — images
    └── /api/ia/* ───────► Flask (:5001) — assistant IA

Variables d'environnement :
  BACKEND_INTERNAL_URL  → NestJS (SSR + proxy)
  AI_SERVICE_URL        → Flask (SSR + proxy IA)
  NEXT_PUBLIC_AUTH_BACKEND_URL → OAuth Google (navigateur)
```

Le frontend n’appelle jamais directement le backend depuis le navigateur pour les routes métier : tout transite par `/api/*` (same-origin, pas de problème CORS).

## Structure des dossiers

```
frontend/
├── src/
│   ├── app/                # Routes App Router
│   │   ├── page.tsx        # Accueil
│   │   ├── catalogue/      # Catalogue produits
│   │   ├── p/[slug]/       # Fiche produit
│   │   ├── panier/         # Panier
│   │   ├── commande/       # Checkout
│   │   ├── compte/         # Espace client
│   │   ├── admin/          # Back-office
│   │   ├── api/            # Proxy vers Nest / Flask
│   │   └── …
│   ├── components/         # Composants UI réutilisables
│   ├── contexts/           # Contextes React (auth, panier…)
│   └── lib/                # Clients API, utilitaires
├── scripts/
│   ├── dev.mjs             # Démarrage dev (Windows-safe)
│   └── clean-next.mjs      # Nettoyage .next
├── public/                 # Assets statiques Next
├── .env.example
└── next.config.ts          # Rewrites /assets, config webpack
```

## Prérequis

- **Node.js** 20+
- **npm**
- **Backend NestJS** en cours d’exécution sur le port **3001**
- *(Optionnel)* **Microservice Flask** sur le port **5001** pour l’assistant IA

## Installation

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Application disponible sur **http://localhost:3000**.

> **Windows** : en cas d’erreur `ENOTEMPTY` / `EPERM` sur `.next`, arrêter tous les processus `node`, puis `npm run dev:clean`.

## Configuration des variables d'environnement (.env.local)

Copier `.env.example` vers `.env.local` :

| Variable | Description |
|----------|-------------|
| `BACKEND_INTERNAL_URL` | URL interne NestJS pour SSR et proxy `/api/*` (défaut `http://127.0.0.1:3001`) |
| `NEXT_PUBLIC_AUTH_BACKEND_URL` | URL publique NestJS pour OAuth Google (défaut `http://127.0.0.1:3001`) |
| `AI_SERVICE_URL` | URL du microservice Flask pour proxy `/api/ia/*` (défaut `http://127.0.0.1:5001`) |

> Next.js charge automatiquement `.env.local` en développement. Le fichier `.env.example` sert de modèle versionné dans le dépôt.

## Commandes disponibles

| Commande | Description |
|----------|-------------|
| `npm run dev` | Serveur de développement (port 3000) |
| `npm run dev:clean` | Nettoie `.next` puis relance le dev |
| `npm run build` | Build de production |
| `npm run start` | Serveur production (après `build`) |
| `npm run lint` | ESLint |
| `npm run clean` | Supprime le dossier `.next` |

## Connexion avec l'API Backend

### Proxy API (`/api/*`)

Les routes `src/app/api/[...path]/route.ts` transfèrent les requêtes vers NestJS :

```
GET  /api/products        →  GET  http://127.0.0.1:3001/products
POST /api/auth/login      →  POST http://127.0.0.1:3001/auth/login
GET  /api/site/layout     →  GET  http://127.0.0.1:3001/site/layout
```

Le client (`src/lib/api.ts`) utilise `/api` comme base URL côté navigateur.

### Images statiques (`/assets/*`)

Configuré dans `next.config.ts` — rewrite vers le backend :

```
GET /assets/product-images/xxx.png  →  http://127.0.0.1:3001/assets/product-images/xxx.png
GET /assets/uploads/home/xxx.jpg    →  http://127.0.0.1:3001/assets/uploads/home/xxx.jpg
```

### Assistant IA (`/api/ia/*`)

Proxy vers Flask (`src/app/api/ia/[...path]/route.ts`) :

```
POST /api/ia/chat       →  POST http://127.0.0.1:5001/chat
POST /api/ia/search     →  POST http://127.0.0.1:5001/search
```

Le JWT client est transmis pour enrichir le contexte utilisateur (recommandations, suivi commande).

### Authentification

- Login / register via `/api/auth/*`
- Token JWT stocké côté client (`localStorage`)
- OAuth Google : redirection directe vers `NEXT_PUBLIC_AUTH_BACKEND_URL/auth/google`

### Ordre de démarrage recommandé

```bash
# Terminal 1 — MongoDB + Backend
cd backend && npm run mongo:up && npm run start:dev

# Terminal 2 — Frontend
cd frontend && npm run dev

# Terminal 3 — IA (optionnel)
cd flask && python run.py
```
