# Family Vault

An encrypted family emergency document vault and AI-assisted guidance platform (Web + Mobile monorepo). Family Vault helps households securely store critical insurance policies, land/property deeds, identity records, and financial documents so designated nominees can locate key details and next steps during emergencies.

## Key Features

- **AES-256-GCM Encrypted Storage**: Uploaded files are encrypted at rest before being persisted on disk (`[12B IV][16B Auth Tag][Ciphertext]`).
- **Role-Aware Vault & Nominee Emergency Release**:
  - **Primary Vault Owner**: Upload documents, manage nominees, review extracted policy/deed references, and control emergency release status (`locked` → `requested` → `released`).
  - **Designated Nominee**: View shared vault status and, once emergency release is granted, access critical documents and guided claim/action steps.
- **Multimodal Document Extraction & Vault Q&A**:
  - Automatically categorizes documents (`insurance`, `land`, `identity`, `financial`, `other`), extracts policy/reference numbers, coverage values, helpline contacts, and generates actionable checklists.
  - Supports **Google Gemini**, local **Ollama** models, and a zero-dependency **built-in deterministic extractor & Q&A engine** fallback.
- **Full-Stack TypeScript Monorepo**:
  - `apps/web`: Next.js 15 + React 19 + Tailwind CSS web app and REST API backend.
  - `apps/mobile`: Expo / React Native mobile client consuming the shared API client.
  - `packages/shared`: Shared TypeScript domain types, validation utilities, and typed API client (`@family-vault/shared`).

## Repository Structure

```text
family-vault/
├── apps/
│   ├── web/            # Next.js 15 web application & API routes
│   └── mobile/         # Expo (React Native) mobile app
├── packages/
│   └── shared/         # Shared types, validation & API client
├── .env.example        # Environment variable template
└── package.json        # npm workspaces root
```

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `apps/web/.env.local` (or `.env` at the project root):

```bash
cp .env.example apps/web/.env.local
```

Key variables:
- `VAULT_MASTER_SECRET` — Strong secret passphrase or 32-byte key used to derive the AES-256-GCM encryption key and sign session tokens (**always change in production**).
- `GEMINI_API_KEY` *(optional)* — Enables Gemini multimodal document parsing and AI chat.
- `OLLAMA_BASE_URL` *(optional)* — Defaults to `http://127.0.0.1:11434` if running local Ollama models.

### 3. Run the web app

```bash
npm run dev:web
```

Open `http://localhost:3000` in your browser.

### 4. Run the mobile app (Expo)

```bash
npm run dev:mobile
```

Set `EXPO_PUBLIC_API_URL` if pointing the mobile app to a non-local backend URL.

### 5. Typecheck & Production Build

```bash
npm run typecheck
npm run build:web
npm run start:web
```

## Security Notes for Production

- Always set a strong, unique `VAULT_MASTER_SECRET` in production.
- Disable or replace the prototype `google_demo` sign-in flow (`apps/web/src/app/api/auth/login/route.ts`) with verified Google OAuth (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`) before storing real sensitive records on a public server.
