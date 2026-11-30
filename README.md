# CropConnect — Intelligent Farmer-to-Market Direct Trading & Bidding Platform

**CropConnect** is a full-stack, multilingual, AI-powered agricultural marketplace connecting farmers directly with buyers and mandis. Built to address the **AgriConnect AI** problem statement (*JNN College of Engineering, Shivamogga — Department of Computer Science & Engineering*), CropConnect eliminates unnecessary intermediaries through transparent competitive buyer offers, **Kannada / Hindi / English** voice-first interaction, CSV-backed market price intelligence, **CropConnect Negotiator AI**, automated **Smart Invoice & Transaction Report PDFs**, and farmer loyalty rewards.

> **Repository & Demo Checklist Alignment:** This repository includes complete frontend and backend source code, SQLite schema and CSV seed ingestion, AI agent workflows, unit tests, environment templates, API documentation, and Apache-2.0 licensing (`LICENSE`).

---

## Table of Contents

1. [Problem Statement & Objectives](#1-problem-statement--objectives)
2. [Implemented Features](#2-implemented-features)
3. [Technology Stack](#3-technology-stack)
4. [System Architecture & Directory Structure](#4-system-architecture--directory-structure)
5. [Database Schema](#5-database-schema)
6. [Dataset Sources & Attribution](#6-dataset-sources--attribution)
7. [Environment Configuration](#7-environment-configuration)
8. [Running Locally & Testing](#8-running-locally--testing)
9. [API Documentation](#9-api-documentation)
10. [Security & GitHub Submission Practices](#10-security--github-submission-practices)
11. [License](#11-license)

---

## 1. Problem Statement & Objectives

Farmers frequently lose margin to intermediaries and face barriers around opaque mandi pricing, fragmented buyer negotiations, and English-only digital interfaces. CropConnect solves these challenges by providing:

- **Direct Farmer-to-Buyer Marketplace:** Free registration for farmers with direct crop listings, photo uploads, and verified buyer discovery.
- **Competitive Bidding & Deterministic Offer Comparison:** Multiple buyers submit competing offers with price, quantity, logistics (`farm_pickup`, `market_delivery`, `shared_transport`), additional charges, and validity dates, ranked deterministically by farmer preferences.
- **Multilingual Voice & Script Accessibility:** Full UI, voice transcription (STT), and audio playback (TTS) in **Kannada (`kn-IN`)**, **Hindi (`hi-IN`)**, and **English (`en-IN`)**, with automatic Kannada/Devanagari script detection.
- **AI-Guided Negotiation (`CropConnect Negotiator AI`):** Compares incoming buyer offers against ingested market modal prices and MSP data, recommends bounded counteroffers, explains trade-offs, and keeps the farmer in full control before any counteroffer is sent or accepted.
- **Automated Documentation & AI Insights (`Smart Invoice` & `Transaction Reports`):** Backend-calculated, downloadable multilingual PDFs with plain-language Gemini explanations and audit trails.
- **Farmer Loyalty Rewards:** Credit/reward points earned for onboarding, listing crops, completing sales, and sharing feedback.

---

## 2. Implemented Features

### Farmer Portal
- **Language-First Onboarding:** Immediate selection between **ಕನ್ನಡ (Kannada)**, **हिन्दी (Hindi)**, and **English**, persisted to the user profile.
- **Voice Assistant (`Talk to CropConnect`):** Record voice queries or type questions in Kannada, Hindi, or English; receives market-grounded Gemini replies spoken back in the matched language.
- **Market Price Intelligence:** Search and filter daily crop snapshots (Modal Price ₹/quintal, MSP ₹/quintal, Arrivals in metric tonnes) with one-tap localized audio summaries.
- **Guided Crop Listing:** Conversational listing flow with real crop photo uploads (`/api/uploads/crop-image`), quantity, location, expected price, and instant market match hints.
- **Intelligent Offer Comparison:** Side-by-side comparison cards highlighting highest payout, best match per farmer preference (`balanced`, `highest_payout`, `farm_pickup`, `full_quantity`), price spread, and delivery terms without inventing missing buyer data.
- **CropConnect Negotiator AI:** Analyzes all active offers against available CSV market data, drafts a fair counteroffer + buyer message, and requires explicit farmer review, editing, and approval before sending to the buyer.
- **Smart Invoices, Transaction Reports & AI Insights:** Auto-generated PDF invoices on finalized sales, custom/daily/weekly/monthly transaction report PDFs, and Gemini plain-language invoice/period summaries.
- **Rewards & Notifications:** Points ledger, milestone badges, feedback rewards, and live notifications for offers, counteroffers, and sales.

### Buyer Portal
- **Marketplace Discovery:** Filter open crop listings by crop name, location, and minimum quantity (kg).
- **Competitive Bidding:** Submit, revise, or withdraw offers with rate per quintal, requested quantity, pickup/delivery mode, additional charges, and offer validity.
- **Counteroffer Negotiation:** View farmer-approved counteroffers and accept, reject, or revise terms directly.
- **Sales, Payment Tracking & PDFs:** Update payment status/references on confirmed trades and download authorized Smart Invoices and Transaction Reports.

---

## 3. Technology Stack

| Layer | Technologies Used in This Repository |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion |
| **Backend** | Node.js, Express 4, `tsx`, Multer (image & audio uploads) |
| **Database** | Built-in Node.js SQLite (`node:sqlite` `DatabaseSync`) with WAL & foreign-key enforcement |
| **AI & Multilingual Voice** | Google `@google/genai` SDK (`gemini-4-hydrogen`, `gemini-3.1-flash-lite`, `gemini-3.5-transcribe`, `gemini-3.8-flash-lite-tts`) + server-side TTS disk cache & regional MP3 audio fallback |
| **PDF Generation** | `pdfkit` with embedded `@fontsource/noto-sans-kannada` and `@fontsource/noto-sans-devanagari` fonts |
| **Authentication & Security** | Node `crypto.scrypt` password hashing, hashed Bearer session tokens, role-based middleware (`farmer` / `buyer`), parameterized SQL queries |
| **Testing & Tooling** | `node:test` (`npx tsx --test`), `tsc --noEmit`, Vite production bundler |

---

## 4. System Architecture & Directory Structure

```text
+-------------------------------------------------------------------+
|                     React 19 + Vite Frontend                      |
|  LanguageWelcome | Farmer Portal | Negotiator AI | Buyer Portal   |
|  useVoiceIO (Mic capture + Audio playback) | Smart Invoice & PDF  |
+---------------------------------+---------------------------------+
                                  | HTTP / JSON / Multipart / PDF
                                  v
+-------------------------------------------------------------------+
|                     Express API Server (server.ts)                |
|  Auth Middleware (Bearer) | Upload Handler (Multer) | Role Checks |
+----+------------------+------------------+-------------------+----+
     |                  |                  |                   |
     v                  v                  v                   v
+----------+   +----------------+   +--------------+   +------------+
| SQLite   |   | Deterministic  |   | Gemini AI &  |   | PDFKit     |
| Database |   | Offer Ranker & |   | Voice Layer  |   | Generator  |
| (WAL)    |   | CSV Ingestor   |   | (STT / TTS / |   | (Invoices  |
|          |   |                |   | Negotiator)  |   | & Reports) |
+----------+   +----------------+   +--------------+   +------------+
```

### Key Directories & Files

```text
├── server.ts                          # Express entry point, API routes, Vite dev/prod integration
├── package.json                       # Scripts and dependencies
├── .env.example                       # Environment variable template (no secrets)
├── LICENSE                            # Apache License 2.0
├── public/assets/aistudio/
│   ├── CropConnect_market_prices_f641b0f9.csv   # Agricultural market price & arrival dataset
│   └── Agriculture_Probelm_statement_4670cf2e.pdf # Reference problem statement
├── shared/
│   ├── types.ts                       # Shared TypeScript interfaces & API contracts
│   └── cropNames.ts                   # Multilingual crop aliases (Kannada, Hindi, English)
├── server/
│   ├── auth/middleware.ts             # Session verification & role authorization
│   ├── comparison/offerComparator.ts  # Deterministic buyer offer comparison & scoring
│   ├── csv/parser.ts                  # Market CSV parser
│   ├── db/
│   │   ├── connection.ts              # SQLite database initialization
│   │   ├── schema.ts                  # Normalized relational schema & additive migrations
│   │   ├── ingestMarketPrices.ts      # Idempotent CSV -> SQLite market_price_records loader
│   │   └── repositories/              # Users, listings, offers, negotiations, sales, invoices, rewards, notifications, audit
│   ├── ai/
│   │   ├── geminiClient.ts            # Gemini SDK client, retry helper & error formatting
│   │   ├── assistant.ts               # Multilingual agricultural AI assistant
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
    ├── i18n/translations.ts           # Kannada, Hindi & English UI strings
    └── components/
        ├── auth/AuthModal.tsx
        ├── onboarding/LanguageWelcome.tsx
        ├── buyer/BuyerDashboard.tsx
        ├── farmer/                    # Home, Voice Assistant, Market Prices, Listings, Offer Comparison, Negotiator AI, Rewards
        └── shared/                    # NotificationsDrawer, InvoicesAndReportsViews
```

---

## 5. Database Schema

SQLite tables defined in `server/db/schema.ts`:

| Table | Purpose |
| :--- | :--- |
| `users` | Farmer and buyer accounts, credentials (`scrypt` hash), role, `preferred_language` |
| `sessions` | Hashed session tokens and expiration timestamps |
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
| `rewards` | Farmer loyalty credit ledger and badge actions |
| `notifications` | Real-time in-app alerts for bids, negotiations, and sales |
| `audit_logs` | Immutable action log for key marketplace, negotiation, and invoice events |

---

## 6. Dataset Sources & Attribution

- **Agricultural Market Dataset (`public/assets/aistudio/CropConnect_market_prices_f641b0f9.csv`):** Marketwise Price & Arrival Report (`28-11-2026`), covering cereals, vegetables, pulses, oilseeds, and commercial crops with MSP (`INR per quintal`), modal price (`INR per quintal`), and arrival volume (`metric tonnes`), aligned with public Indian agricultural mandi reporting (**Agmarknet / eNAM / data.gov.in** formats).
- **Fonts & Typography:** `@fontsource/noto-sans-kannada` and `@fontsource/noto-sans-devanagari` (SIL Open Font License) for multi-script web and PDF rendering.
- **AI Models:** Google Gemini API via `@google/genai`.

---

## 7. Environment Configuration

Copy `.env.example` to `.env` (never commit `.env` or real API keys to version control):

```env
# Required for Gemini AI assistant, Negotiator AI, Transaction Intelligence, and STT/TTS
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Public or local application URL
APP_URL="http://localhost:3000"

# Optional override path for the SQLite database file
CROPCONNECT_DB_PATH="data/cropconnect.sqlite"
```

---

## 8. Running Locally & Testing

### Prerequisites
- **Node.js 22+** (uses built-in `node:sqlite` and `node:test`)
- **npm**

### Install & Start Development Server
```bash
npm install
cp .env.example .env   # Add your GEMINI_API_KEY
npm run dev
```
The Express + Vite server starts at `http://localhost:3000`, automatically initializes the SQLite schema, ingests `CropConnect_market_prices_f641b0f9.csv`, and seeds initial marketplace demo data.

### Typecheck & Production Build
```bash
npm run lint           # Runs tsc --noEmit
npm run build          # Builds the Vite frontend into dist/
NODE_ENV=production npm start
```

### Run Backend & Feature Tests
```bash
npx tsx --test server/csv/parser.test.ts server/db/database.test.ts server/marketplace.test.ts server/extensions.test.ts
```

---

## 9. API Documentation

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
| `POST` | `/api/ai/assistant` | Optional | Multilingual crop & market-price AI assistant |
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

### Rewards & Notifications
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/rewards` | Farmer | View farmer loyalty points & reward history |
| `POST` | `/api/feedback` | Farmer | Submit feedback and earn loyalty points |
| `GET` | `/api/notifications` | Bearer | List user notifications and unread count |
| `POST` | `/api/notifications/:id/read` | Bearer | Mark single notification as read |
| `POST` | `/api/notifications/read-all` | Bearer | Mark all notifications as read |

---

## 10. Security & GitHub Submission Practices

- Keep `.env`, SQLite files (`data/*.sqlite`), and uploaded binaries out of public commits (`.gitignore` excludes `data/` and `.env`).
- Never hardcode `GEMINI_API_KEY`, passwords, or private tokens in frontend or backend files; Gemini calls run exclusively through backend routes in `server.ts`.
- All financial calculations (offer payouts, invoice subtotals, additional charges, report totals) are executed deterministically on the backend, and Smart Invoices clearly indicate non-GST trade summary status unless verified tax registration is supplied.

---

## 11. License

Licensed under the **Apache License, Version 2.0**. See [`LICENSE`](./LICENSE) for full terms and conditions.
