# AuraFlow

> Hyper-Personalized AI-Native CRM for Modern Commerce Brands

AuraFlow is a production-hardened, AI-native Customer Relationship Management (CRM) platform designed specifically for direct-to-consumer (D2C) brands to design, simulate, and launch personalized customer engagement campaigns. Using Google Gemini 2.5 Flash, AuraFlow translates natural language audience prompts into precise database segments, compiles dynamic personalized copywriting, and provides automated business intelligence reporting.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Why AuraFlow Exists](#why-auraflow-exists)
- [Key Features](#key-features)
- [Architecture Diagram](#architecture-diagram)
- [Technology Stack](#technology-stack)
- [Folder Structure](#folder-structure)
- [Environment Variables](#environment-variables)
- [Installation Guide](#installation-guide)
- [Run Instructions](#run-instructions)
- [API Overview](#api-overview)
- [Important Tradeoffs](#important-tradeoffs)
- [FDE Talking Points](#fde-talking-points)
- [Deployment](#deployment)

---

## Project Overview

AuraFlow bridges the gap between raw ecommerce customer transactions and meaningful, outcome-driven marketing campaigns. It allows marketing managers to ingest customer directories and order lists via CSVs, compile precise customer segments with natural language prompts, draft campaign templates using AI, run async delivery lifecycle simulations (Email, SMS, WhatsApp, Push), and track funnel conversions in real time.

## Problem Statement

Traditional enterprise CRMs are complex, expensive, and require technical expertise to set up database filters or write queries. Furthermore, copywriting, audience segment translation, and analytics tracking are often fragmented across different tools (e.g., Mailchimp, SQL clients, and external messaging gateways). For modern D2C teams, this separation introduces friction and delays, causing missed opportunities for re-engaging customers.

## Why AuraFlow Exists

AuraFlow is built to simplify these workflows. It leverages LLMs as core execution engines rather than just text generators. With AuraFlow, a marketer can type a command like *"Find Gold tier skincare customers who spent over ₹5,000 but haven't ordered in 60 days"* and immediately have a verified MongoDB query, a segment size count, sample customer previews, and high-impact messaging drafts ready for dispatch in under 5 seconds.

---

## Key Features

1. **Customer Ingestion**: Scalable bulk CSV parser that reads customer directories and registers tier assignments.
2. **Order Ingestion**: Bulk order history parser that automatically links transactions to customers and recalculates spends/loyalty tiers.
3. **AI Audience Builder**: Translates natural language prompts into secure, optimized MongoDB query filters using Gemini.
4. **AI Customer Intelligence**: Automatically parses active database trends and aggregates them into high-level business reports.
5. **AI Campaign Generator**: Dynamically drafts messaging copy (subject lines, templates, calls-to-action) matching target segment contexts.
6. **Personalized Campaigns**: Resolves placeholders (e.g. `{{name}}`, `{{preferredCategory}}`) with customer document fields at delivery.
7. **Channel Simulation**: Simulates realistic asynchronous delivery progression (Sent → Delivered → Opened → Clicked → Purchased/Failed) with segment-based probabilities.
8. **Webhook Processing**: Receives and processes event callbacks atomically to prevent race conditions during updates.
9. **Analytics Dashboard**: Tracks delivery funnels, conversion rates, open rates, and click-through metrics under a unified group aggregation model.
10. **AI Advisor**: LLM-powered context-aware assistant loaded with direct business performance statistics.
11. **Account Authentication**: Supports account registration and login with unique usernames, hashed passwords, and secure sessions.
12. **Account Data Isolation**: Customer, order, campaign, communication, and insight records are scoped to the authenticated account.

### Existing database data

On startup, the backend assigns legacy records without an owner to the `test_user` account, preserving that account's existing dataset. The migration also replaces globally unique customer and order identifiers with per-account unique indexes. If legacy records exist but no `test_user` account is present, startup stops with an explicit error rather than assigning the data to the wrong account. New registrations start with isolated data and do not inherit another account's records.

---

## Architecture Diagram

```
       [ Frontend UI (Next.js) ]
                   │
                   ▼ (HTTP Rest / SWR)
       [ Backend API (Node / Express) ] ◄──► [ Gemini AI Services ]
                   │
       ┌───────────┴───────────┐
       ▼                       ▼
 [ MongoDB Database ]   [ Campaign Engine ]
                               │
                               ▼ (HTTP Loopback Callback)
                       [ Channel Simulator ]
                               │
                               ▼ (Secured Webhook Callback)
                       [ Webhook Processor ]
                               │
                               ▼
                       [ Analytics Engine ]
```

---

## Technology Stack

### Frontend
- **Framework**: Next.js 15 (App Router, React 19)
- **Styling**: TailwindCSS & shadcn/ui components
- **State & Data Fetching**: SWR (Stale-While-Revalidate)
- **Icons**: Lucide React

### Backend
- **Runtime**: Node.js & TypeScript
- **Framework**: Express.js
- **Logging**: Pino structured logs
- **Validation**: Zod (for runtime environment and API payloads)

### Database
- **Provider**: MongoDB (hosted or local)
- **ODM**: Mongoose

### AI Integration
- **Model**: Google Gemini 2.5 Flash API
- **SDK**: `@google/generative-ai`

### Deployment
- **Frontend hosting**: Vercel
- **Backend hosting**: Railway (Docker / Node runtime)

---

## Folder Structure

```
AuraFlow/
├── auraflow-backend/          # Backend Application
│   ├── src/
│   │   ├── config/            # Env and Database configurations
│   │   ├── controllers/       # Route request controllers
│   │   ├── middleware/        # Rate limits, errors, and async handlers
│   │   ├── models/            # Mongoose Schema Definitions
│   │   ├── routes/            # API Route definitions
│   │   ├── services/          # Business logic (Campaign, Gemini, Audience)
│   │   └── utils/             # Parsers, logger, constants
│   ├── package.json
│   ├── tsconfig.json
│   └── Procfile               # Production execution directives
│
└── auraflow-frontend/         # Next.js Client
    ├── src/
    │   ├── app/               # Next.js pages and layouts
    │   ├── components/        # React components (ui, layouts, dashboard)
    │   ├── hooks/             # Custom SWR endpoints hooks
    │   └── lib/               # API clients and utility functions
    ├── package.json
    └── tailwind.config.ts
```

---

## Environment Variables

### Backend Variables (`auraflow-backend/.env`)

| Variable Name | Purpose | Example Format |
| :--- | :--- | :--- |
| `PORT` | Listening port for Express server | `5000` |
| `MONGODB_URI` | Connection string to MongoDB instance | `mongodb://localhost:27017/auraflow` |
| `GEMINI_API_KEY` | Access key for Google Gemini model | `AIzaSy...` |
| `FRONTEND_URL` | Base URL of frontend for CORS | `http://localhost:3000` |
| `WEBHOOK_BASE_URL` | App public address for webhook routing | `http://localhost:5000` |
| `WEBHOOK_SECRET` | Token signature to secure webhook path | `AURAFLOW_SECURE_TOKEN` |
| `AUTH_SECRET` | Random secret of at least 32 characters for signing login sessions | Generate a unique secret |
| `NODE_ENV` | Run context (development, production) | `development` |

### Frontend Variables (`auraflow-frontend/.env.local`)

| Variable Name | Purpose | Example Format |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Backend URL endpoint | `http://localhost:5000` |

---

## Installation Guide

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB running locally or on MongoDB Atlas

### Backend Setup
1. Open a terminal in the backend folder:
   ```bash
   cd auraflow-backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
4. Populate your variables, especially `GEMINI_API_KEY`, `WEBHOOK_SECRET`, and `AUTH_SECRET`. Generate a unique session secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

### Frontend Setup
1. Open a terminal in the frontend folder:
   ```bash
   cd ../auraflow-frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env.local` file from the example:
   ```bash
   cp .env.example .env.local
   ```

---

## Run Instructions

### Start Backend (Development mode)
```bash
cd auraflow-backend
npm run dev
```

### Start Frontend
```bash
cd auraflow-frontend
npm run dev
```
Open `http://localhost:3000` in your web browser.

---

## API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/customer/upload` | Upload customer details (CSV) |
| `POST` | `/api/customer/upload-orders` | Upload order transactions history (CSV) |
| `POST` | `/api/audience/build` | Build audience segment filter |
| `POST` | `/api/campaigns/generate-message` | Compile copy message via Gemini |
| `POST` | `/api/campaigns/create` | Launch a campaign (starts asynchronous lifecycle) |
| `GET` | `/api/campaigns` | List all active campaigns |
| `GET` | `/api/campaigns/:campaignId` | Retrieve campaign metrics and live event timeline |
| `POST` | `/api/webhook` | Webhook receiver endpoint (secured by token signature) |

---

## Important Tradeoffs

### 1. MongoDB Document Store vs. PostgreSQL Relational
We chose MongoDB to handle D2C customer schemas. Customer documents frequently contain custom fields, transaction counts, and varying tier details. MongoDB’s mixed fields model avoids complex relational schemas. While referential integrity is checked in Mongoose validators, we prioritize schema flexibility for customer properties.

### 2. Embedded Communication Events Array
Instead of split table joins, campaign events are embedded directly inside customer communications (`Communication.events`). This denormalized structure allows for high-throughput reads. Generating campaign performance funnels (aggregating click-through/delivery rates) requires scanning only single documents, which reduces queries.

### 3. Integrated Loopback Channel Simulator
The simulation server runs in the same Express process as the backend. This setup eliminates the need to configure public webhook endpoints on staging services like Railway. It ensures instant webhook processing during local development.

### 4. Single Process (No Kafka / BullMQ)
AuraFlow is scoped as a functional system. We did not introduce Redis, Kafka, or BullMQ to avoid setup overhead for evaluators. Instead, background actions run as asynchronous Node event loops, and rate limits are managed in-memory. In production, this would scale to separate worker pipelines running on Redis-backed message brokers.

---

## FDE Talking Points

Here is how AuraFlow demonstrates professional-grade Forward Deployed Engineering:

- **AI-Native Engineering**: Gemini is integrated with structured JSON responses (`responseMimeType: "application/json"`). Safety filters are balanced to prevent false positives in product copywriting, and a custom API rate limiter prevents cost overruns.
- **Customer Outcome Focus**: Features are designed for brand value, such as dynamic template customization (`{{name}}`) and loyalty tiers. Marketers can easily target specific customer profiles without SQL expertise.
- **Robust Data Pipelines**: File ingestion is managed through optimized upserts (`bulkWrite`) and aggregated loyalty recalculations. This avoids memory leaks and sequential N+1 query storms.
- **Secure Webhook Loopback**: Webhook endpoints verify signatures with HMAC comparison. Updates are performed atomically using Mongoose `$push` and `$ne` filters to prevent data loss from concurrent status updates.
- **Product Thinking**: Pre-built mock CSV files are included in the workspace to allow reviewers to run the ingestion flows immediately. The layout is optimized to make sandbox testing clear and simple.

---

## Deployment

### Frontend URL
[https://auraflow-frontend.vercel.app](https://auraflow-frontend.vercel.app)

### Backend URL
[https://auraflow-backend-production.up.railway.app](https://auraflow-backend-production.up.railway.app)

### Video Walkthrough
A recorded browser walkthrough of the end-to-end smoke test is available locally in the artifacts directory:
[smoke_test_flow_1781433015165.webp](file:///C:/Users/neela/.gemini/antigravity-ide/brain/e972c9e5-5e11-4ff7-ad71-f6c9a52296fa/smoke_test_flow_1781433015165.webp)
