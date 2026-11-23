# Deploying WiyataxLMS to Vercel (SaaS Cloud & Self-Hosted Guide)

**WiyataxLMS** runs on **Vite + React**, **Firebase Firestore & Auth**, and **Vercel Serverless Functions (`/api/*`)** (including the **Gemini AI FAQ Assistant** at `/api/gemini/chat` and **Public REST API v1** at `/api/public-v1`).

---

## 1. Configure Environment Variables in Vercel

Open your Vercel project → **Settings** → **Environment Variables**, and configure the following for **Production** and **Preview**:

| Variable | Required? | Purpose & Security Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Recommended (AI FAQ)** | Google AI Studio API key powering `gemini-3.1-flash-lite` in `/api/gemini/chat`. **Never** prefix with `VITE_` so it stays strictly server-side. |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Google Maps Platform key for interactive campus maps. If omitted, `/profil` renders an institutional address card cleanly without errors. |
| `CRON_SECRET` | Optional (Cron Backup) | Random bearer secret to authorize scheduled `/api/cron-backup` invocations. |

---

## 2. Deployment Workflow

### Option A: Automated GitHub Deployment (`main`)
1. Verify all local checks pass before pushing:
   ```bash
   npm run lint
   npx tsc -p api/tsconfig.json --noEmit
   npx eslint firestore.rules
   npm run build
   ```
2. Push to `main`. Vercel builds using `vercel.json`:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Functions Directory:** `api/`

### Option B: Manual CLI Deployment
```bash
npm install -g vercel
vercel login
vercel --prod
```

---

## 3. Required: Register Authorized Domains in Firebase & Google OAuth

To allow Google Sign-In on **`/admin`** and **`/portal`** as well as **Google Drive Media/Backup** uploads on your live domain (preventing `auth/unauthorized-domain`):

1. Open [Firebase Console](https://console.firebase.google.com/) → project **`gen-lang-client-0051880144`**.
2. Navigate to **Authentication** → **Settings** → **Authorized domains** → **Add domain**:
   - Your `.vercel.app` deployment hostname
   - Your custom SaaS wildcard or institutional domain (e.g., `portal.yourcampus.edu`)
3. If using the **Google Drive API** inside Admin CMS, add the same origins under **Authorized JavaScript origins** in your Google Cloud OAuth Client.

---

## 4. Connecting Custom Institutional Domains (Self-Hosted or SaaS)

1. In Vercel: **Settings** → **Domains** → add your institution domain (e.g., `campus.yourdomain.edu` or `*.wiyataxlms.cloud`).
2. Configure DNS records:
   - **A Record** (`@`): `76.76.21.21`
   - **CNAME Record** (`www` or tenant subdomain): `cname.vercel-dns.com`
3. Vercel automatically provisions Let's Encrypt TLS certificates.

---

## 5. Post-Deploy Verification Checklist

1. `https://<domain>/` — Home, Demo Command Bar (`ID/EN`, Tenant & Theme Presets), navigation, & AI FAQ widget.
2. `https://<domain>/docs` — Developer Documentation & API Playground (`/api/public-v1`).
3. `https://<domain>/api/health` — Returns HTTP `200` with `"status": "ok"` and `"platformName": "WiyataxLMS"`.
4. `https://<domain>/api/uptime` — Runs live latency probes across API endpoints and Firestore REST.
5. `https://<domain>/api/gemini/chat` (`GET`) — Confirms `"geminiConfigured": true` once `GEMINI_API_KEY` is saved.
6. `https://<domain>/sitemap.xml` & `https://<domain>/robots.txt` — Verifies dynamic sitemap generation.
7. `https://<domain>/admin` — Sign in with your registered Admin Google account, seed initial data if needed, and verify CMS updates.

---

## 6. Deploying Firestore Security Rules

Whenever `firestore.rules` is updated:
```bash
npx eslint firestore.rules
firebase deploy --only firestore:rules --project gen-lang-client-0051880144
```
