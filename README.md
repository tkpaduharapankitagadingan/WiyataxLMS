# WiyataxLMS — White-Label Academic Portal, Multi-Tenant LMS & Open API Template

[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-19.x-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore_%26_Auth-DD2C00?logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Gemini AI](https://img.shields.io/badge/Gemini_AI-3.1_Flash_Lite-4285F4?logo=google&logoColor=white)](https://ai.google.dev/)
[![Cloudflare Workers](https://img.shields.io/badge/Deploy-Cloudflare_Workers-F38020?logo=cloudflare&logoColor=white)](./DEPLOY_CLOUDFLARE.md)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com/)

**WiyataxLMS** is a production-ready, white-label Academic Portal & Learning Management System template built for both **Self-Hosted single-campus deployments** and **Multi-Tenant SaaS Cloud operations (SIAKADCloud-style)**. Designed cleanly for K-12 academies, universities, and early learning centers, it bundles bilingual (`ID / EN`) switching, live multi-skin theme presets, online admissions, student & guardian portals, guardrailed AI FAQ assistance, a 5-role RBAC Admin CMS, and Open REST APIs (`/docs`).

---

## Documentation Map

| Document | Audience | Overview |
| :--- | :--- | :--- |
| [`PANDUAN_DEVELOPER_PEMULA.md`](./PANDUAN_DEVELOPER_PEMULA.md) | **Getting Started / Buyers** | Local installation, project layout, adding pages/tenants, and pre-push verification checks. |
| [`DOCS_API.md`](./DOCS_API.md) | **External Developers & Partners** | Full reference for Public REST API v1, `X-API-Key`, `/api/tenant-resolve`, `/api/r2-storage`, Webhooks, CDN Gateway, & `/api/gemini/chat`. |
| [`DEPLOY_CLOUDFLARE.md`](./DEPLOY_CLOUDFLARE.md) | **Cloudflare DevOps / SaaS** | Cloudflare Workers (`wrangler.jsonc`), native R2 storage, KV rate limits & tenant cache, Cron Triggers, and Multi-Root SaaS + CNAME domains. |
| [`DEPLOY_VERCEL.md`](./DEPLOY_VERCEL.md) | **Vercel DevOps / Maintainers** | Vercel deployment, `GEMINI_API_KEY` & Maps setup, custom domains, Firebase Authorized Domains, & Cron Jobs. |
| [`KEAMANAN_DAN_TROUBLESHOOTING.md`](./KEAMANAN_DAN_TROUBLESHOOTING.md) | **All Teams** | 5-tier RBAC security architecture, AI guardrails, CDN allowlists, and troubleshooting guide. |
| [`security_spec.md`](./security_spec.md) | **Security Auditors** | Firestore Rules security invariants and blocked exploit scenarios. |

> **Interactive API Portal:** Open **`/docs`** in the running app to test endpoints live via the built-in API Playground.

---

## Key Platform Features

### 1. White-Label Demo Command Bar & Dual Deployment
- **Deployment Architecture Toggle**: Switch live between **SaaS Cloud (Multi-Tenant)** (`*.wiyataxlms.cloud`) and **Self-Hosted** (`custom domain / VPS / Vercel`) previews.
- **Multi-Tenant Blueprints**: Instant live switching across **K-12 Global Academy**, **University / Tech Institute**, and **Early Learning Center**, dynamically adapting cohort tracks, directory data, and brand copy.
- **Live Theme Presets & Dark Mode**: Switch between **SaaS Modern Crisp**, **Midnight Slate Dark**, **Warm Editorial Academic**, **Classic Campus Orange**, and **Community Social Teal**, plus custom CSS & XML skinning inside Admin CMS.
- **Bilingual `ID / EN` Switcher & Guided Tour**: Full Indonesian/English toggle across every public view, admin panel, and the AI FAQ assistant.

### 2. Core Public & Academic Portal Routes
- **Home & Profile (`/`, `/profil`)**: Institutional overview, accreditation & curriculum badges, faculty directory, activity gallery, and drag-reordered homepage sections.
- **News & Insights (`/berita`, `/berita/:slug`)**: Supports WYSIWYG HTML + Show Source editor, WordPress `.xml` (WXR) / `.json` archive importer, read-time estimation, and Schema.org structured metadata.
- **Academic Calendar & Document Commons (`/kalender`)**: Event calendar with cohort filters and downloadable campus documents delivered through multi-provider CDN links.
- **Online Admissions (`/ppdb`)**: Structured multi-cohort registration form generating instant tracking codes backed by validated Firestore writes.
- **Help Center, Tickets & AI FAQ (`/bantuan` + Floating Widget)**:
  - **Guardrailed AI Assistant (`gemini-3.1-flash-lite`)**: Answers questions from live Firestore collections and platform docs while rejecting prompt injection, off-topic queries, and sensitive PII extraction.
  - **Support Tickets (`TKT-...`)**: Visitors create and track support inquiries directly with registrar staff.
- **Student & Guardian Portal (`/portal`)**: Dual login via verified Google Account or unique **Access Code** (includes 1-click Demo Access Code `WX-DEMO-2026`).

### 3. Developer Platform (`/docs`) & 5-Role Admin CMS (`/admin`)
- **5-Role RBAC Managed in UI**: `admin`, `teacher`, `staff`, `parent`, and `student` with promotion, suspension, and access code issuance.
- **Appearance Studio**: Visual palette/typography controls, Custom CSS editor, Theme XML import/export, 1-click preset gallery, and side-by-side Live Preview.
- **Media, CDN & 5-Mode Backup**: Upload assets to Firebase Storage, Cloudinary, AWS S3/R2, or Google Drive with Workspace domain lock and `full`, `partial`, `incremental`, `text_code`, and `media` backups.
- **Uptime Monitor, Visitor Stats & Audit Logs**: Real-time endpoint latency probes (`/api/uptime`), visitor counters, and immutable audit trails.

---

## Project Structure

```text
.
├── api/                         # Edge/Serverless API Handlers (Cloudflare Workers + Vercel + Vite Dev)
│   ├── _cfTypes.ts & _runtime.ts# WorkerEnv, WebCrypto RS256 Firebase JWT verifier, & KV rate limiter
│   ├── gemini/chat.ts           # POST /api/gemini/chat — Bilingual Guardrailed AI Assistant
│   ├── public-v1.ts             # GET  /api/public-v1 — Open REST API (optional X-API-Key + KV limit)
│   ├── tenant-resolve.ts        # GET/POST /api/tenant-resolve — Multi-root SaaS & DoH DNS check
│   ├── r2-storage.ts            # GET/POST/DELETE /api/r2-storage — Native Cloudflare R2 binding
│   ├── school-feed.ts           # GET  /api/school-feed — Cached summary + latest posts
│   ├── cdn-gateway.ts           # GET  /api/cdn-gateway — Allowlisted media CDN & R2 proxy
│   ├── health.ts                # GET  /api/health — Runtime, R2/KV & database health status
│   ├── uptime.ts                # GET  /api/uptime — Live API & Firestore latency probes
│   ├── cron-backup.ts           # Scheduled JSON snapshot endpoint (Cron -> R2 + KV)
│   ├── sitemap.ts               # GET  /sitemap.xml — Dynamic XML Sitemap (+ /docs)
│   └── tsconfig.json            # Serverless TypeScript config
├── worker.ts                    # Cloudflare Workers unified fetch() + scheduled() Cron entrypoint
├── wrangler.jsonc               # Wrangler SPA Assets, R2, KV, Cron & SAAS_ROOT_DOMAINS config
├── public/                      # Static root assets (wiyatax-logo.svg, PWA icons, robots.txt)
├── src/
│   ├── contexts/DemoContext.tsx # Bilingual ID/EN, SaaS/Self-Hosted, Worker tenant & preset state
│   ├── components/
│   │   ├── admin/               # Appearance, RBAC, Media/R2/Backup, Multi-Domain, Reports, DevOps
│   │   ├── views/               # Home, Profile, NewsBlog, Calendar, Help, Admissions, Portal, Docs, Admin
│   │   ├── DemoCommandBar.tsx   # Multi-tenant, deployment mode, theme & language switcher bar
│   │   ├── SchoolAiAssistant.tsx# Guardrailed AI chat widget (Floating, /bantuan, /docs)
│   │   └── LiveFaqWidget.tsx    # Floating FAQ, AI chat, Support Ticket & tracking widget
│   ├── data/seedData.ts         # Default white-label seed records & curated visual assets
│   ├── services/                # Firestore, R2, DoH DNS, & ecosystem service layer
│   ├── utils/                   # Dynamic SEO JSON-LD, Theme Engine CSS/XML, WP WXR parser
│   ├── App.tsx                  # SPA Router, 5-role Auth listener, & conditional Analytics
│   └── firebase.ts              # Firebase SDK & Google Auth setup
├── firestore.rules              # RBAC Firestore security rules
├── vite.config.ts               # Vite 8, PWA Workbox, & local /api/* dev middleware
└── vercel.json                  # Optional Vercel SPA rewrites, security headers, & Cron schedules
```

---

## Running Locally

```bash
# 1. Install dependencies (Node >= 20 or Bun >= 1.3)
npm install

# 2. Copy environment template (add GEMINI_API_KEY in local .env if testing AI chat)
cp .env.example .env

# 3. Start local Vite development server on port 3000 (serves React SPA + /api/* endpoints)
npm run dev

# 4. Or preview / deploy directly with Cloudflare Workers (Wrangler + Assets + KV/R2/Cron)
npm run cf:dev
npm run cf:deploy
```

Open **`http://localhost:3000`** in your browser (Developer API Docs are at `http://localhost:3000/docs`).

### Pre-Push Verification Checklist

```bash
npm run lint                                   # Type-check & ESLint React frontend (src/)
npx tsc -p api/tsconfig.json --noEmit          # Type-check serverless API handlers (api/)
npx eslint firestore.rules                     # Validate Firestore rules syntax & security plugin
npm run build                                  # Verify production Vite bundle in dist/
```
