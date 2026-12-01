# CropConnect — Intelligent Farmer-to-Market Direct Trading, Bidding & AgriMart Platform

**CropConnect** is a full-stack, multilingual, AI-powered agricultural marketplace connecting farmers directly with buyers and mandis. Built to address the **AgriConnect AI** problem statement (*JNN College of Engineering, Shivamogga — Department of Computer Science & Engineering*), CropConnect eliminates unnecessary intermediaries through transparent competitive buyer offers, **Kannada / Hindi / English** voice-first interaction, CSV-backed market price intelligence, **CropConnect Negotiator AI**, automated **Smart Invoice & Transaction Report PDFs**, and **CropConnect AgriMart** (*"Earn through farming. Save on farming."*) so farmers can redeem earned loyalty points for farming essentials.

> **Repository & Demo Checklist Alignment:** This repository includes complete frontend and backend source code, SQLite schema and CSV seed ingestion, Gemini AI & voice workflows, AgriMart rewards marketplace, unit & integration tests, environment templates, API documentation, and Apache-2.0 licensing (`LICENSE`).

---

## Table of Contents

1. [Problem Statement & Objectives](#1-problem-statement--objectives)
2. [Implemented Features](#2-implemented-features)
3. [AI Tools & Models Used](#3-ai-tools--models-used)
4. [Datasets Used & Attribution](#4-datasets-used--attribution)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture & Directory Structure](#6-system-architecture--directory-structure)
7. [Database Schema](#7-database-schema)
8. [Setup Instructions (Local Installation & Configuration)](#8-setup-instructions-local-installation--configuration)
9. [Running Tests & Production Build](#9-running-tests--production-build)
10. [API Documentation](#10-api-documentation)
11. [Security & GitHub Submission Practices](#11-security--github-submission-practices)
12. [License](#12-license)

---

## 1. Problem Statement & Objectives

Farmers frequently lose margin to intermediaries and face barriers around opaque mandi pricing, fragmented buyer negotiations, and English-only digital interfaces. CropConnect solves these challenges by providing:

- **Direct Farmer-to-Buyer Marketplace:** Free registration for farmers with direct crop listings, photo uploads, and verified buyer discovery.
- **Competitive Bidding & Deterministic Offer Comparison:** Multiple buyers submit competing offers with price, quantity, logistics (`farm_pickup`, `market_delivery`, `shared_transport`), additional charges, and validity dates, ranked deterministically by farmer preferences.
- **Multilingual Voice & Script Accessibility:** Full UI, voice transcription (STT), and audio playback (TTS) in **Kannada (`kn-IN`)**, **Hindi (`hi-IN`)**, and **English (`en-IN`)**, with automatic Kannada/Devanagari script detection.
- **AI-Guided Negotiation (`CropConnect Negotiator AI`):** Compares incoming buyer offers against ingested market modal prices and MSP data, recommends bounded counteroffers, explains trade-offs, and keeps the farmer in full control before any counteroffer is sent or accepted.
- **Automated Documentation & AI Insights (`Smart Invoice` & `Transaction Reports`):** Backend-calculated, downloadable multilingual PDFs with plain-language Gemini explanations and audit trails.
- **Rewards-to-Purchasing Value (`CropConnect AgriMart`):** Farmers earn points through registration, listings, completed sales, and feedback, and redeem them directly for discounts on agricultural tools, fertilizers, organic manure, seeds, sprayers, irrigation gear, and safety equipment.

---

## 2. Implemented Features

### Farmer Portal
- **Language-First Onboarding:** Immediate selection between **ಕನ್ನಡ (Kannada)**, **हिन्दी (Hindi)**, and **English**, persisted to the user profile.
- **Voice Assistant (`Talk to CropConnect`):** Record voice queries or type questions in Kannada, Hindi, or English; receives market-grounded and AgriMart-grounded Gemini replies spoken back in the matched language.
- **Market Price Intelligence:** Search and filter daily crop snapshots (Modal Price ₹/quintal, MSP ₹/quintal, Arrivals in metric tonnes) with one-tap localized audio summaries.
- **Guided Crop Listing:** Conversational listing flow with real crop photo uploads (`/api/uploads/crop-image`), quantity, location, expected price, and instant market match hints.
- **Intelligent Offer Comparison:** Side-by-side comparison cards highlighting highest payout, best match per farmer preference (`balanced`, `highest_payout`, `farm_pickup`, `full_quantity`), price spread, and delivery terms without inventing missing buyer data.
- **CropConnect Negotiator AI:** Analyzes all active offers against available CSV market data, drafts a fair counteroffer + buyer message, and requires explicit farmer review, editing, and approval before sending to the buyer.
- **Smart Invoices, Transaction Reports & AI Insights:** Auto-generated PDF invoices on finalized sales, custom/daily/weekly/monthly transaction report PDFs, and Gemini plain-language invoice/period summaries.
- **CropConnect AgriMart (`AgriMart – Shop with Rewards`):**
  - Browse 8 agricultural categories and search across English, Kannada, and Hindi names/descriptions.
  - View live Rewards Wallet balance, equivalent INR discount (`100 points = ₹10` default, configurable by admin), and unified earn/redeem/refund transaction ledger.
  - Cart and checkout with backend-verified discount calculation (`Final Payable = Product Subtotal + Delivery Charges - Reward Discount`), configurable minimum redemption (`100 pts`), maximum discount cap (`50%`), free delivery threshold (`₹1,000`), Cash on Delivery (COD) + Points, and idempotent order submission.
  - Order tracking and farmer cancellation of `pending`/`confirmed` orders with automatic stock and reward point restoration.
  - Role-protected **AgriMart Admin Panel** for product CRUD, image uploads, inventory stock management, reward/delivery rule configuration, and order status/refund management.

### Buyer Portal
- **Marketplace Discovery:** Filter open crop listings by crop name, location, and minimum quantity (kg).
- **Competitive Bidding:** Submit, revise, or withdraw offers with rate per quintal, requested quantity, pickup/delivery mode, additional charges, and offer validity.
- **Counteroffer Negotiation:** View farmer-approved counteroffers and accept, reject, or revise terms directly.
- **Sales, Payment Tracking & PDFs:** Update payment status/references on confirmed trades and download authorized Smart Invoices and Transaction Reports.

---

## 3. AI Tools & Models Used

All AI features run strictly on the backend through the official **Google `@google/genai` SDK** (`^3.6.1`) using `GEMINI_API_KEY` (never exposed to browser clients):

| Feature / Capability | Module | Primary Model(s) & Fallback Chain | Details |
| :--- | :--- | :--- | :--- |
| **Multilingual Agricultural & AgriMart Assistant** | `server/ai/assistant.ts` | `gemini-4-hydrogen` → fallback `gemini-3.1-flash-lite` | Answers crop price, selling, and AgriMart product/points queries in Kannada, Hindi, or English grounded strictly in live SQLite market records and AgriMart catalog/wallet data. |
| **CropConnect Negotiator AI** | `server/ai/negotiator.ts` | `gemini-4-hydrogen` (with `ThinkingLevel`) → `gemini-3.1-flash-lite` → `gemini-3.8-flash-lite` | Structured JSON output recommending bounded counteroffers against competing bids and CSV modal/MSP prices; requires explicit farmer approval before sending. |
| **Offer Comparison Explainer** | `server/ai/assistant.ts` | `gemini-4-hydrogen` → `gemini-3.1-flash-lite` | Summarizes trade-offs across competing buyer bids in plain Kannada, Hindi, or English. |
| **Invoice & Transaction Intelligence AI** | `server/ai/transactionIntelligence.ts` | `gemini-4-hydrogen` (with `ThinkingLevel`) → `gemini-3.1-flash-lite` → `gemini-3.8-flash-lite` | Generates plain-language breakdowns of finalized Smart Invoices and highlights period anomalies in Transaction Reports. |
| **Multilingual Speech-to-Text (STT)** | `server/ai/voice.ts` | `gemini-3.5-transcribe` → `gemini-4-hydrogen` → `gemini-3.1-flash-lite` | Transcribes recorded farmer voice queries (`multipart/form-data` audio) in native Kannada (`ಕನ್ನಡ`), Hindi (`हिन्दी`), or English scripts. |
| **Multilingual Text-to-Speech (TTS)** | `server/ai/voice.ts` | `gemini-3.8-flash-lite-tts` → `gemini-3.8-flash-tts` (`v1beta` `speechConfig`) | Synthesizes natural Kannada, Hindi, and English audio with in-memory + disk caching (`data/tts-cache/`), regional audio fallback, and browser speech synthesis fallback. |

---

## 4. Datasets Used & Attribution

### 1. Agricultural Mandi Market Price & Arrival Dataset
- **File Path:** `public/assets/aistudio/CropConnect_market_prices_f641b0f9.csv`
- **Source Report:** *Marketwise Price & Arrival Report (28-11-2026)*, aligned with Indian agricultural mandi reporting (**Agmarknet / eNAM / data.gov.in** schemas)
- **Date Range Covered:** `2026-11-26` to `2026-11-28` (`report_date`: `2026-11-28`)
- **Dataset Size:** **75 records** across **25 unique agricultural commodities** and **5 commodity groups**:
  - **Cereals:** Bajra (Pearl Millet/Cumbu), Barley (Jau), Jowar (Sorghum), Maize, Paddy (Common), Paddy (Fine/Superfine/Grade A), Ragi (Finger Millet), Wheat
  - **Pulses:** Arhar (Tur/Red Gram), Bengal Gram (Gram), Black Gram (Urd Beans), Green Gram (Moong), Masur (Lentil), Peas (Dry)
  - **Oil Seeds:** Groundnut, Mustard, Sesamum (Til), Soyabean, Sunflower
  - **Fibre Crops:** Cotton, Jute
  - **Vegetables:** Onion, Potato, Tomato
- **Schema Columns:**
  - `report_date`, `price_date`, `commodity_group`, `commodity`, `msp_rs_per_quintal`, `modal_price_rs_per_quintal`, `arrival_metric_tonnes`, `price_unit`, `arrival_unit`, `source_report`
- **Ingestion Behavior:** On server startup (`server/db/ingestMarketPrices.ts`), the CSV is idempotently parsed and loaded into `market_price_records`, preserving missing MSP/modal fields honestly as `null` without fabricating prices.

### 2. CropConnect AgriMart Starter Demo Catalog
- **Seed Source:** `server/agrimart/repository.ts` (`seedInitialAgriMartCatalog`) + custom SVG assets in `public/assets/agrimart/*.svg`
- **Coverage:** **8 agricultural categories** and **10 clearly labeled demo products** (`is_demo = 1`) spanning sprayers, bio-fertilizers, vegetable seed kits, hand tools, neem cake manure, drip irrigation kits, spray safety gear, and harvest tarpaulins.
- **Behavior:** Seeded once when `agrimart_products` is empty; clearly marked as **Demo Catalog** in the UI until replaced or managed via the AgriMart Admin dashboard.

### 3. Reference Document & Typography
- **Problem Statement PDF:** `public/assets/aistudio/Agriculture_Probelm_statement_4670cf2e.pdf`
- **Multi-Script Fonts:** `@fontsource/noto-sans-kannada` and `@fontsource/noto-sans-devanagari` (SIL Open Font License) for UI and PDFKit report/invoice rendering.

---

## 5. Technology Stack

| Layer | Technologies Used in This Repository |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion |
| **Backend** | Node.js 22+, Express 4, `tsx`, Multer (crop, AgriMart image & audio uploads) |
| **Database** | Built-in Node.js SQLite (`node:sqlite` `DatabaseSync`) with WAL & foreign-key enforcement |
| **AI & Multilingual Voice** | Google `@google/genai` SDK (`gemini-4-hydrogen`, `gemini-3.1-flash-lite`, `gemini-3.8-flash-lite`, `gemini-3.5-transcribe`, `gemini-3.8-flash-lite-tts`, `gemini-3.8-flash-tts`) |
| **PDF Generation** | `pdfkit` with embedded `@fontsource/noto-sans-kannada` and `@fontsource/noto-sans-devanagari` fonts |
| **Authentication & Security** | Node `crypto.scrypt` password & admin passcode hashing, hashed Bearer session tokens, role middleware (`farmer` / `buyer` / `isAdmin`), parameterized SQL queries |
| **Testing & Tooling** | `node:test` (`npx tsx --test`), `tsc --noEmit`, Vite production bundler |

---

## 6. System Architecture & Directory Structure

```text
+------------------------------------------------------------------------+
|                        React 19 + Vite Frontend                        |
|  LanguageWelcome | Farmer Portal | Negotiator AI | AgriMart | Buyer    |
|  useVoiceIO (Mic capture + Audio playback) | Smart Invoice & PDFs      |
+-----------------------------------+------------------------------------+
                                    | HTTP / JSON / Multipart / PDF
                                    v
+------------------------------------------------------------------------+
|                      Express API Server (server.ts)                    |
|  Auth Middleware (Bearer) | Upload Handler (Multer) | Role/Admin Guard |
+----+------------------+------------------+--------------------+--------+
     |                  |                  |                    |
     v                  v                  v                    v
+----------+   +----------------+   +--------------+   +-----------------+
| SQLite   |   | Deterministic  |   | Gemini AI &  |   | PDFKit          |
| Database |   | Offer Ranker,  |   | Voice Layer  |   | Generator       |
| (WAL)    |   | CSV Ingestor & |   | (STT / TTS / |   | (Invoices &     |
|          |   | AgriMart Quote |   | Negotiator)  |   | Reports)        |
+----------+   +----------------+   +--------------+   +-----------------+
```

### Key Directories & Files

```text
├── server.ts                          # Express entry point, API routes, Vite dev/prod integration
├── package.json                       # Scripts and dependencies
├── .env.example                       # Environment variable template (no secrets)
├── LICENSE                            # Apache License 2.0
├── public/assets/
│   ├── aistudio/
│   │   ├── CropConnect_market_prices_f641b0f9.csv   # Market price & arrival CSV dataset (75 rows)
│   │   └── Agriculture_Probelm_statement_4670cf2e.pdf # Reference problem statement
│   └── agrimart/*.svg                 # Product illustrations for starter AgriMart catalog
├── shared/
│   ├── types.ts                       # Shared TypeScript interfaces & API contracts
│   └── cropNames.ts                   # Multilingual crop aliases (Kannada, Hindi, English)
├── server/
│   ├── auth/middleware.ts             # Session verification, role checks & requireAdmin guard
│   ├── agrimart/
│   │   ├── redemption.ts              # Backend points-to-INR discount & quote calculator
│   │   ├── repository.ts              # Catalog seed, cart, atomic checkout, cancel/refund & admin CRUD
│   │   ├── routes.ts                  # /api/agrimart Express router
│   │   └── agrimart.test.ts           # AgriMart unit & HTTP integration tests
│   ├── comparison/offerComparator.ts  # Deterministic buyer offer comparison & scoring
│   ├── csv/parser.ts                  # Market CSV parser
│   ├── db/
│   │   ├── connection.ts              # SQLite database initialization
│   │   ├── schema.ts                  # Normalized relational schema & additive migrations
│   │   ├── ingestMarketPrices.ts      # Idempotent CSV -> SQLite market_price_records loader
│   │   └── repositories/              # Users, listings, offers, negotiations, sales, invoices, rewards, notifications, audit
│   ├── ai/
│   │   ├── geminiClient.ts            # Gemini SDK client, retry helper & error formatting
│   │   ├── assistant.ts               # Multilingual agricultural + AgriMart AI assistant
│   │   ├── negotiator.ts              # CropConnect Negotiator AI + deterministic bounds
│   │   ├── transactionIntelligence.ts # AI explanations for invoices & transaction summaries
│   │   └── voice.ts                   # Multilingual STT, TTS, disk cache & fallback audio
│   ├── pdf/
│   │   ├── pdfFonts.ts                # Kannada & Devanagari font registration for PDFKit
│   │   ├── invoicePdf.ts              # CropConnect Smart Invoice PDF builder
│   │   └── reportPdf.ts               # Transaction Report PDF builder
│   ├── reports/transactionReports.ts  # Period aggregation & report generation
│   └── *.test.ts                      # Unit & integration tests (node:test)
└── src/
    ├── App.tsx                        # Main application shell & portal routing
    ├── context/                       # AuthContext & LanguageContext
    ├── hooks/useVoiceIO.ts            # Microphone recording, STT upload & audio playback
    ├── i18n/
    │   ├── translations.ts            # Kannada, Hindi & English core UI strings
    │   ├── extensionTranslations.ts   # Offer Comparison, Negotiator AI, Invoices & Reports strings
    │   └── agrimartTranslations.ts    # AgriMart Store, Cart, Wallet, Orders & Admin strings
    └── components/
        ├── auth/AuthModal.tsx
        ├── onboarding/LanguageWelcome.tsx
        ├── buyer/BuyerDashboard.tsx
        ├── farmer/                    # Home, Voice Assistant, Market Prices, Listings, Offer Comparison, Negotiator AI, Rewards
        ├── agrimart/                  # AgriMartView & AgriMartAdminPanel
        └── shared/                    # NotificationsDrawer, InvoicesAndReportsViews
```

---

## 7. Database Schema

SQLite tables defined in `server/db/schema.ts`:

| Table | Purpose |
| :--- | :--- |
| `users` | Farmer and buyer accounts, credentials (`scrypt` hash), role, `preferred_language`, `is_admin` flag |
| `sessions` | Hashed Bearer session tokens and expiration timestamps |
| `farmer_profiles` | Village, district, state, farm size, primary crops |
| `buyer_profiles` | Business name, business type, city, district, verification flag |
| `crop_listings` | Crop listings with `commodity_match`, quantity (kg), expected ₹/quintal, status |
| `crop_images` | Uploaded crop photo metadata linked to listings |
| `buyer_offers` | Competitive buyer bids, delivery mode, additional charges, validity, status |
| `negotiation_counteroffers` | Farmer counteroffer drafts, AI rationale/suggested price, buyer responses, status history |
| `sales` | Finalized trades with `transaction_code`, subtotal, charges, total INR, payment status |
| `invoices` | Unique `invoice_number`, versioned financial breakdown, generated PDF file path |
| `transaction_reports` | Period summaries (`daily`, `weekly`, `monthly`, `custom`) and generated PDF paths |
| `market_price_records` | Ingested CSV mandi modal prices, MSP, and arrival metric tonnes |
| `rewards` | Farmer loyalty points earned (`registration`, `crop_listing`, `completed_sale`, `feedback`) & badges |
| `notifications` | Real-time in-app alerts for bids, negotiations, sales, and AgriMart orders |
| `audit_logs` | Immutable action log for marketplace, negotiation, invoice, and AgriMart events |
| `agrimart_categories` | Multilingual AgriMart categories (8 seeded categories) |
| `agrimart_products` | Product catalog, original/sale INR prices, max redeemable points, stock, `is_demo` flag |
| `agrimart_marketplace_settings` | Admin-configurable conversion rate, min points, max discount %, delivery fee, COD toggle & passcode hash |
| `agrimart_cart_items` | Farmer shopping cart lines linked to products |
| `agrimart_orders` | AgriMart orders with `idempotency_key`, discount, delivery, payment & order status, delivery address |
| `agrimart_order_items` | Immutable snapshot of ordered product prices and quantities |
| `agrimart_reward_transactions` | Immutable AgriMart points redemption & cancellation/refund ledger (`reference_code`, `idempotency_key`) |

---

## 8. Setup Instructions (Local Installation & Configuration)

### Prerequisites
- **Node.js 22+** (required for built-in `node:sqlite` and `node:test`)
- **npm** (bundled with Node.js)
- A **Google Gemini API key** from Google AI Studio (required for AI Assistant, Negotiator AI, Transaction Intelligence, Speech-to-Text, and Text-to-Speech)

### Step 1: Clone & Install Dependencies
```bash
git clone <your-repository-url>
cd <repository-folder>
npm install
```

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env` (never commit `.env` or API keys to version control):
```bash
cp .env.example .env
```
Edit `.env` with your values:
```env
# Required for Gemini AI assistant, Negotiator AI, Transaction Intelligence, and STT/TTS
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Public or local application URL
APP_URL="http://localhost:3000"

# Optional override path for the SQLite database file (defaults to data/cropconnect.db if omitted in connection.ts)
CROPCONNECT_DB_PATH="data/cropconnect.sqlite"

# Optional server-side passcode for AgriMart Admin access.
# If left empty, the first signed-in user opening AgriMart -> Admin creates a hashed passcode in SQLite.
AGRIMART_ADMIN_PASSCODE=""
```

### Step 3: Start the Application (Development Mode)
```bash
npm run dev
```
- Starts the Express + Vite full-stack server on **`http://localhost:3000`**.
- Automatically initializes the SQLite schema, ingests all **75 market rows** from `public/assets/aistudio/CropConnect_market_prices_f641b0f9.csv`, seeds starter marketplace accounts/listings, and seeds the **8 categories / 10 demo products** for **CropConnect AgriMart**.

### Demo Accounts (Seeded Automatically on Fresh Database)
| Role | Name | Phone / Email | Password |
| :--- | :--- | :--- | :--- |
| **Farmer** | Ramesh Gowda | `9845011111` / `farmer@cropconnect.in` | `password123` |
| **Buyer 1** | Anitha Rao | `9845022222` / `buyer1@cropconnect.in` | `password123` |
| **Buyer 2** | Prakash Shetty | `9845033333` / `buyer2@cropconnect.in` | `password123` |

> **AgriMart Admin Setup:** If `AGRIMART_ADMIN_PASSCODE` is set in `.env`, sign in and enter that passcode inside **AgriMart → Admin** to elevate your account (`isAdmin`). If `AGRIMART_ADMIN_PASSCODE` is unset, the first signed-in user to submit a passcode (minimum 6 characters) locks the store's `scrypt`-hashed admin credential in SQLite.

---

## 9. Running Tests & Production Build

### Typecheck & Production Build
```bash
npm run lint           # Runs tsc --noEmit
npm run build          # Builds the Vite frontend into dist/
NODE_ENV=production npm start
```

### Run All Backend & Integration Test Suites
```bash
npx tsx --test server/csv/parser.test.ts server/db/database.test.ts server/marketplace.test.ts server/extensions.test.ts server/agrimart/agrimart.test.ts
```

---

## 10. API Documentation

### System & Market Intelligence
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & SQLite dataset health status |
| `GET` | `/api/market-prices/summary` | Public | Dataset summary (commodities count, report date) |
| `GET` | `/api/market-prices` | Public | Query commodity snapshots (`?group=&q=`) or raw records (`?view=records`) |

### Authentication & Profile
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a free farmer or buyer account |
| `POST` | `/api/auth/login` | Public | Sign in with phone/email and password |
| `POST` | `/api/auth/logout` | Bearer | Revoke current session token |
| `GET` | `/api/auth/me` | Bearer | Fetch current authenticated profile |
| `PATCH` | `/api/auth/language` | Bearer | Update preferred language (`kn-IN`, `hi-IN`, `en-IN`) |

### AI Assistant & Multilingual Voice
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/assistant` | Optional | Multilingual crop, market-price & AgriMart AI assistant |
| `POST` | `/api/ai/compare-offers` | Farmer | AI summary explaining buyer offers on a listing |
| `POST` | `/api/voice/transcribe` | Public | Speech-to-Text (`multipart/form-data` `audio` field) |
| `POST` | `/api/voice/speak` | Public | Text-to-Speech synthesis (`audio/wav` or `audio/mpeg`) |

### Crop Listings & Buyer Offers
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/listings` | Public | Browse/filter active marketplace listings |
| `GET` | `/api/farmer/listings` | Farmer | View farmer's own listings |
| `POST` | `/api/uploads/crop-image` | Farmer | Upload crop photograph (`photo` multipart file, max 5 MB) |
| `POST` | `/api/listings` | Farmer | Create a new crop listing |
| `POST` | `/api/listings/:id/cancel` | Farmer | Cancel an open crop listing |
| `GET` | `/api/listings/:id/offers` | Bearer | View offers on a listing (role-scoped) |
| `GET` | `/api/farmer/offers` | Farmer | List all offers received by farmer |
| `GET` | `/api/buyer/offers` | Buyer | List all offers submitted by buyer |
| `POST` | `/api/offers` | Buyer | Submit a competitive offer on an open listing |
| `PATCH` | `/api/offers/:id` | Buyer | Update a pending buyer offer |
| `POST` | `/api/offers/:id/withdraw` | Buyer | Withdraw a pending buyer offer |
| `POST` | `/api/offers/:id/accept` | Farmer | Accept offer, create finalized sale & generate Smart Invoice |
| `POST` | `/api/offers/:id/reject` | Farmer | Reject a buyer offer |

### Offer Comparison & CropConnect Negotiator AI
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/farmer/listings/:listingId/compare-offers` | Farmer | Deterministic multi-criteria offer comparison |
| `POST` | `/api/negotiator/analyze` | Farmer | Run CropConnect Negotiator AI with CSV market context |
| `GET` | `/api/farmer/negotiations` | Farmer | List farmer counteroffers & negotiation history |
| `GET` | `/api/buyer/negotiations` | Buyer | List farmer counteroffers sent to buyer |
| `POST` | `/api/negotiations/counteroffer` | Farmer | Save draft or send farmer-approved counteroffer |
| `PATCH` | `/api/negotiations/:id` | Farmer | Edit a draft counteroffer |
| `POST` | `/api/negotiations/:id/send` | Farmer | Approve and send a draft counteroffer to buyer |
| `POST` | `/api/negotiations/:id/cancel` | Farmer | Cancel a pending counteroffer |
| `POST` | `/api/negotiations/:id/respond` | Buyer | Buyer accepts, rejects, or revises counteroffer |

### Sales, Smart Invoices, PDF Reports & AI Transaction Intelligence
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/sales` | Bearer | List confirmed/completed/cancelled sales |
| `POST` | `/api/sales/:id/complete` | Farmer | Mark sale completed & award completion reward points |
| `POST` | `/api/sales/:id/payment` | Bearer | Update payment status (`pending`, `paid`, `failed`) & reference |
| `POST` | `/api/sales/:id/cancel` | Farmer | Cancel an uncompleted sale |
| `GET` | `/api/invoices` | Bearer | List authorized Smart Invoices |
| `GET` | `/api/invoices/:id/download` | Bearer | Download Smart Invoice PDF (`?lang=kn-IN\|hi-IN\|en-IN`) |
| `GET` | `/api/reports/summary` | Bearer | Compute period transaction totals & crop breakdown |
| `GET` | `/api/reports` | Bearer | List previously generated transaction reports |
| `POST` | `/api/reports/generate` | Bearer | Generate and store a downloadable Transaction Report PDF |
| `GET` | `/api/reports/:id/download` | Bearer | Download Transaction Report PDF |
| `POST` | `/api/ai/explain-invoice` | Bearer | Gemini plain-language breakdown of an authorized invoice |
| `POST` | `/api/ai/explain-transactions` | Bearer | Gemini period insight & anomaly review |

### CropConnect AgriMart (Store, Cart, Wallet, Orders & Admin)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/agrimart/categories` | Public | List active AgriMart categories with product counts |
| `GET` | `/api/agrimart/products` | Public | Search/filter products (`?category=&q=&inStockOnly=true`) |
| `GET` | `/api/agrimart/products/:id` | Public | Fetch product details & marketplace settings |
| `GET` | `/api/agrimart/settings` | Public | Read active conversion, limit, delivery & COD settings |
| `GET` | `/api/agrimart/wallet` | Farmer | Unified wallet balance, equivalent INR discount & reward ledger |
| `GET` | `/api/agrimart/cart` | Farmer | Fetch cart items & live checkout quote (`?requestedPoints=`) |
| `POST` | `/api/agrimart/cart/items` | Farmer | Add product to cart (`productId`, `quantity`) |
| `PATCH` | `/api/agrimart/cart/items/:id` | Farmer | Update cart item quantity |
| `DELETE` | `/api/agrimart/cart/items/:id` | Farmer | Remove item from cart |
| `GET` | `/api/agrimart/orders` | Farmer | List farmer's AgriMart orders |
| `POST` | `/api/agrimart/orders` | Farmer | Atomic checkout with points redemption & `idempotencyKey` |
| `GET` | `/api/agrimart/orders/:id` | Bearer | Fetch single order (owner or admin only) |
| `POST` | `/api/agrimart/orders/:id/cancel` | Farmer | Cancel `pending`/`confirmed` order and restore stock & points |
| `GET` | `/api/agrimart/admin/status` | Bearer | Check user admin status and configuration state |
| `POST` | `/api/agrimart/admin/claim` | Bearer | Verify `AGRIMART_ADMIN_PASSCODE` or claim first-run admin passcode |
| `GET` | `/api/agrimart/admin/overview` | Admin | Fetch all categories, products, orders, settings & reward ledger |
| `POST` | `/api/agrimart/admin/upload-image` | Admin | Upload product image (`photo` multipart file) |
| `POST` | `/api/agrimart/admin/products` | Admin | Create AgriMart product |
| `PATCH` | `/api/agrimart/admin/products/:id` | Admin | Edit product price, stock, details, or active status |
| `DELETE` | `/api/agrimart/admin/products/:id` | Admin | Deactivate product |
| `PATCH` | `/api/agrimart/admin/settings` | Admin | Update conversion rule, min/max limits, delivery fee & COD |
| `PATCH` | `/api/agrimart/admin/orders/:id/status` | Admin | Transition order/payment status & trigger refunds |

### Rewards & Notifications
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/rewards` | Farmer | View farmer loyalty points, AgriMart wallet breakdown & ledger |
| `POST` | `/api/feedback` | Farmer | Submit feedback and earn loyalty points (`+20`) |
| `GET` | `/api/notifications` | Bearer | List user notifications and unread count |
| `POST` | `/api/notifications/:id/read` | Bearer | Mark single notification as read |
| `POST` | `/api/notifications/read-all` | Bearer | Mark all notifications as read |

---

## 11. Security & GitHub Submission Practices

- Keep `.env`, SQLite files (`data/*.sqlite`, `data/*.db`), and uploaded binaries out of public commits (`.gitignore` excludes `data/` and `.env`).
- Never hardcode `GEMINI_API_KEY`, `AGRIMART_ADMIN_PASSCODE`, passwords, or private tokens in frontend or backend files; all Gemini calls run exclusively through backend routes in `server.ts`.
- All financial calculations (offer payouts, invoice subtotals, report totals, and AgriMart discounts/payables) are executed deterministically on the backend inside database transactions, and Smart Invoices clearly indicate non-GST trade summary status unless verified tax registration is supplied.

---

## 12. License

Licensed under the **Apache License, Version 2.0**. See [`LICENSE`](./LICENSE) for full terms and conditions.
