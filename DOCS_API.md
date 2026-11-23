# WiyataxLMS — Public REST API, Webhooks & Integration Reference

This reference documents the public headless endpoints, webhooks, and AI FAQ service provided by **WiyataxLMS** for partner apps, multi-campus dashboards, mobile clients, and external developers.

> **Interactive Browser Playground:** Visit **`/docs`** in your deployed portal (e.g., `https://demo.wiyataxlms.dev/docs`) to inspect payloads and execute live requests.

---

## 1. Privacy & Security Guarantees

All public endpoints follow **Privacy by Design**:
- **Exposed Publicly:** Institution profile (`site_settings`), online admissions status (`ppdbOpen`), published articles (`published: true`), published academic calendar events, public document links (`isPublicDownload: true`), and aggregate visitor counters (`site_stats`).
- **Strictly Isolated (Never Exposed):** Applicant PII (`ppdb_registrations`), individual student progress reports (`student_reports`), portal passes & access codes, staff/parent emails (`user_roles`), support tickets, and server environment secrets.

---

## 2. Serverless API Endpoints (`/api/*`)

### A. `GET /api/public-v1` (Unified Public REST API)

Fetch one or multiple public resources in a single JSON payload.

**Query Parameter:**
- `resource` *(optional, default: `all`)*: `all` | `settings` | `posts` | `events` | `downloads` | `stats`

**Optional API Key Authentication:**
- Header: `X-API-Key: <key_generated_in_admin_cms>`
- Or query parameter: `?api_key=<key>`
- Anonymous limit: **30 requests/minute**.
- Verified SHA-256 API key limit: **120 requests/minute** (configurable in Admin CMS → Developer Ops).

**Example (`cURL`):**
```bash
curl -s "https://demo.wiyataxlms.dev/api/public-v1?resource=all" \
  -H "X-API-Key: wx_live_example_key"
```

**Example Response (`200 OK`):**
```json
{
  "apiVersion": "v1",
  "platform": "WiyataxLMS",
  "school": "Wiyatax Global Academy",
  "npsn": "WX-8804210",
  "authenticatedKey": true,
  "keyPrefix": "wx_live_...",
  "rateLimitPerMin": 120,
  "generatedAt": "2026-11-19T08:00:00.000Z",
  "settings": {
    "schoolName": "Wiyatax Global Academy",
    "npsn": "WX-8804210",
    "accreditation": "Grade A · ISO 21001 Certified",
    "curriculum": "Adaptive Blended LMS Curriculum",
    "academicYear": "2026/2027",
    "ppdbOpen": true,
    "operatingHours": "Mon – Sat · 07:30 – 16:00 WIB",
    "email": "admissions@wiyataxlms.dev",
    "mapsUrl": "https://maps.google.com/?q=Jakarta+Selatan"
  },
  "posts": [],
  "events": [],
  "downloads": [],
  "stats": {
    "totalVisits": 150,
    "todayVisits": 12,
    "lastDate": "2026-11-19"
  },
  "latencyMs": 94
}
```

---

### B. `GET /api/school-feed`

Cached institutional feed (`s-maxage=60`) returning institution profile metadata and up to 12 latest published posts. Ideal for external widgets and mobile news feeds.

---

### C. `GET /api/cdn-gateway`

Edge-cached media proxy with SSRF protection. Only trusted CDN providers and native R2 keys are allowlisted:
- Native **Cloudflare R2** binding (`?r2Key=media/...`) & `*.r2.dev` / `*.r2.cloudflarestorage.com`
- `firebasestorage.googleapis.com` & `storage.googleapis.com`
- `drive.google.com` & `lh3.googleusercontent.com`
- `res.cloudinary.com`
- `wiyataxlms.dev`, `wiyataxlms.cloud`, `wiyatax.edu.id`, & `siakad-cloud.app`
- `*.amazonaws.com`

**Examples:**
```text
GET /api/cdn-gateway?r2Key=media/k12/dokumen-resmi/handbook.pdf
GET /api/cdn-gateway?driveId=1AbCdEfGhIjKlMnOpQrStUvWxYz
GET /api/cdn-gateway?url=https%3A%2F%2Ffirebasestorage.googleapis.com%2F...&info=1
```

---

### D. `GET | POST /api/tenant-resolve` (Multi-Tenant Domain & KV Resolver)

- `GET /api/tenant-resolve`: Resolves the active `hostname` against Cloudflare KV (`WIYATAX_KV`) → Firestore `tenant_domains/{hostname}` and returns configured `platformRootDomains`, `saasTargetCname`, and `isDemoHost`.
- `POST /api/tenant-resolve` *(Admin Firebase Bearer token)*: Supports `{ "action": "purge_cache", "hostname": "..." }` (invalidates KV edge cache) and `{ "action": "check_dns", "hostname": "...", "expectedToken": "..." }` (verifies `CNAME` and `_wiyatax-verify` `TXT` via Cloudflare DoH).

---

### E. `GET | POST | DELETE /api/r2-storage` (Native Cloudflare R2 Media & Backups)

- `GET /api/r2-storage?key=media/...`: Streams public media directly from Cloudflare R2 (`WIYATAX_R2`). Backup keys (`backups/...`) and object listing (`?prefix=backups/`) require a verified Firebase Bearer token.
- `POST /api/r2-storage` *(Staff/Admin Firebase Bearer token)*: Accepts `multipart/form-data` (`file`, `category`, `tenantSlug`) up to 25 MB, or `application/json` (`kind: "backup"`, `contentBase64`) for admin backup archives.
- `DELETE /api/r2-storage?key=...` *(Staff/Admin Firebase Bearer token)*: Deletes the specified object key from `WIYATAX_R2`.

---

### F. `GET /api/health`, `GET /api/uptime`, & `GET /sitemap.xml`

- `/api/health`: Returns active runtime (`cloudflare-workers`, `vercel`, or `node-dev`), R2/KV binding status, Firebase/Firestore readiness, and Maps availability.
- `/api/uptime`: Executes parallel live probes across `/api/health`, `/api/public-v1`, `/api/school-feed`, `/api/tenant-resolve`, and Firestore REST.
- `/sitemap.xml` (`/api/sitemap`): Dynamically generates an XML Sitemap covering `/`, `/profil`, `/berita`, `/kalender`, `/bantuan`, `/ppdb`, `/docs`, and every published `/berita/:slug` URL.

---

### F. `POST /api/gemini/chat` (AI FAQ & Docs Assistant)

Multi-turn conversational endpoint powered by **`gemini-3.1-flash-lite`** (`ThinkingLevel.MINIMAL`) indexed from institution settings, published FAQs, news posts, calendar events, public downloads, and API docs.

**Request Body (`application/json`):**
```json
{
  "mode": "parent",
  "lang": "en",
  "deployMode": "saas",
  "schoolName": "Wiyatax Global Academy",
  "messages": [
    { "role": "user", "text": "How does online admissions work?" }
  ]
}
```
- `mode`: `"parent"` (default FAQ mode) or `"developer"` (technical REST API integration focus).
- `lang`: `"id"` or `"en"`.
- Protected by pre-filter regex guards and strict `systemInstruction` guardrails that block off-topic requests, prompt injection, exploit queries, and private data extraction.

---

## 3. Outbound Webhook Consumer Example (Node.js / Express)

When an administrator registers your webhook endpoint inside **Admin CMS → API, Uptime & Audit**, WiyataxLMS sends `POST` JSON notifications on `post.published`, `event.published`, `ppdb.created`, and `backup.completed` with the header `X-Wiyatax-Event`:

```ts
import express from 'express';

const app = express();
app.use(express.json());

app.post('/webhook/wiyatax', (req, res) => {
  const { event, school, timestamp, data } = req.body;
  console.log(`[${timestamp}] Event ${event} from ${school}:`, data);
  res.status(200).json({ received: true });
});
```
