# WiyataxLMS — Cloudflare Workers Deployment Guide (Demo, Single-School & SaaS Cloud)

WiyataxLMS runs natively on **Cloudflare Workers** via `worker.ts` and `wrangler.jsonc`, combining static SPA assets (`ASSETS`), Edge API routes (`/api/*`, `/sitemap.xml`, `/r2/*`), **Cloudflare R2** object storage & backup archives, **Cloudflare KV** rate limiting & tenant cache, and **Cloudflare Cron Triggers** (`scheduled()`).

---

## 1. Prerequisites

- Node.js `>= 20` and npm / Bun
- A Cloudflare account with **Workers Paid or Free**, **R2 Object Storage**, and **Workers KV** enabled
- A Firebase project configured in `firebase-applet-config.json` (Firestore + Google Auth)

Install Wrangler globally or use `npx wrangler`:
```bash
npm install
npx wrangler login
```

---

## 2. Provision Cloudflare R2 & KV Resources

Create the R2 bucket and KV namespace referenced in `wrangler.jsonc`:

```bash
# 1. Create the R2 bucket for media & automated backup snapshots
npx wrangler r2 bucket create wiyataxlms-storage

# 2. Create the KV namespace for edge rate limits & hostname->tenant routing cache
npx wrangler kv namespace create WIYATAX_KV
```

Copy the generated KV `id` (and optional `preview_id`) into `wrangler.jsonc`:
```jsonc
"kv_namespaces": [
  {
    "binding": "WIYATAX_KV",
    "id": "YOUR_KV_NAMESPACE_ID"
  }
]
```

> **Note:** Both `WIYATAX_KV` and `WIYATAX_R2` are cleanly optional during preview/local dev — API handlers gracefully fall back when bindings aren't attached, and activate full edge caching + R2 persistence as soon as bound.

---

## 3. Configure Environment Variables & Secrets

Non-secret configuration lives in `wrangler.jsonc` (`"vars"`):
- `SAAS_ROOT_DOMAINS`: Comma-separated list of built-in platform root domains shown in the Admin CMS subdomain dropdown (default: `"wiyataxlms.cloud,wiyatax.edu.id,siakad-cloud.app"`).
- `R2_PUBLIC_BASE_URL` *(optional)*: Custom R2 public CDN URL (e.g., `https://cdn.wiyataxlms.cloud`). Leave empty to serve safely through `/api/cdn-gateway?r2Key=...` or `/r2/<key>`.

Store sensitive secrets via Wrangler CLI (**never commit secrets into `wrangler.jsonc`**):
```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put CRON_SECRET
```

---

## 4. Test Locally & Deploy to Cloudflare Workers

```bash
# Build dist/ and launch full local Worker + Static Assets + Cron/KV/R2 emulation
npm run cf:dev

# Deploy production bundle + Worker to Cloudflare Edge
npm run cf:deploy
```

Test Cron Triggers locally in Wrangler:
```bash
curl "http://localhost:8787/__scheduled?cron=0+2+*+*+*"
```

---

## 5. Three Production Topologies

### A. Showcase Demo Mode (`*.workers.dev`)
Deploy immediately with `npm run cf:deploy`. On `*.workers.dev`, `localhost`, or AI Studio preview hosts (`isDemoHost: true`), visitors see the full interactive **Demo Command Bar** (SaaS vs Self-Hosted toggle, K-12 / University / Early Years tenant presets, live Theme Presets, Dark Mode, and `ID / EN` switcher).

### B. Single-School Production (`Self-Hosted`)
1. Point your school domain (e.g., `portal.myschool.edu`) to your Cloudflare Worker via **Workers & Pages → Custom Domains**.
2. Open **Admin CMS → Profile, Domains & Import**, select **Custom Institution Domain (CNAME)** or register your exact hostname with `Deploy Mode = Self-Hosted`.
3. Once verified (`active`), `worker.ts` resolves your hostname automatically and hides the SaaS demo simulator bar from school visitors.

### C. Multi-Tenant SaaS Cloud (`SIAKADCloud`-style)
1. Configure **more than 1 built-in root domain** in `wrangler.jsonc` (`SAAS_ROOT_DOMAINS`, e.g. `wiyataxlms.cloud,wiyatax.edu.id,siakad-cloud.app`).
2. Add wildcard DNS records (`*.wiyataxlms.cloud`, `*.wiyatax.edu.id`, etc.) or attach **Cloudflare for SaaS (Custom Hostnames)** pointing to `edge.wiyataxlms.cloud` as the fallback origin.
3. In **Admin CMS → Profile, Domains & Import**, schools or platform admins can:
   - Choose a built-in root domain from the dropdown + enter a custom subdomain (`school-slug.wiyatax.edu.id`), OR
   - Enter a custom school domain (`portal.school.sch.id`), copy the generated `CNAME` + `_wiyatax-verify` `TXT` records, and click **Verify DNS** (live Cloudflare DoH lookup).
4. `worker.ts` + `/api/tenant-resolve` caches every `tenant:host:<hostname>` record in `WIYATAX_KV` for sub-millisecond edge resolution.

---

## 6. Firebase Authentication Authorized Domains

Remember to authorize every production Workers domain, SaaS root domain (`wiyataxlms.cloud`), or custom domain in **Firebase Console → Authentication → Settings → Authorized domains**, and re-run `DeployRules` / `firebase deploy --only firestore:rules` whenever updating `firestore.rules`.

---

## 7. Cloudflare R2 Free-Tier Guard & Overuse Protection

Cloudflare R2 does **not** have a native hard billing cap in the Cloudflare Dashboard (free tier = **10 GB/month storage, 1M Class A ops, 10M Class B ops** on Standard class; excess usage is billed pay-as-you-go). To protect your card from unexpected overage:

1. **Built-in Worker Hard Guard (`wrangler.jsonc` `"vars"`):**
   - `R2_FREE_TIER_GUARD="true"`
   - `R2_MAX_STORAGE_BYTES="8589934592"` (8 GiB worker ceiling — 2 GB safety buffer under 10 GB)
   - `R2_MAX_MONTHLY_CLASS_A="800000"` (stops R2 writes/uploads at 800k ops/month before hitting 1M)
   - `R2_MAX_UPLOAD_MB="10"` (caps individual uploads at 10 MB)
   - `caches.default` Edge Cache + `120 req/min` IP rate limiting on `/api/cdn-gateway` & `/r2/*` prevents repeat media views or bots from consuming R2 Class B operations.
   - Scheduled Cron backups in `backups/scheduled/` automatically prune snapshots beyond the newest **14 files**.
2. **Cloudflare Dashboard R2 Settings (`wiyataxlms-storage → Settings`):**
   - Keep **Default Storage Class = `Standard`** (Infrequent Access is not included in the free tier).
   - Keep **Public Development URL = `disabled`** so traffic goes through the rate-limited & edge-cached Worker (`/r2/*` or `/api/cdn-gateway`).
   - Under **Object Lifecycle Rules**, add a rule for prefix `backups/scheduled/` → **Delete objects after 30 days**.
   - Under **Account Home → Notifications**, create a **Billing Usage Alert** (e.g., `$0.50` or `$1`).

