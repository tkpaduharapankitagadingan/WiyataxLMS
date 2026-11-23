# Panduan Developer & Kustomisasi Template WiyataxLMS

Panduan ini membantu developer pemula, pembeli template (CodeCanyon / white-label agency), maupun tim AI-assisted coding memahami arsitektur **WiyataxLMS** agar dapat melakukan rebranding, deploy Self-Hosted maupun SaaS Multi-Tenant, dan menjaga keamanan database.

---

## 1. Arsitektur 3 Lapisan Utama

1. **Frontend React + Vite (`src/`)**:
   - `src/App.tsx`: Router SPA (`/`, `/profil`, `/berita`, `/kalender`, `/bantuan`, `/ppdb`, `/portal`, `/docs`, `/admin`) + listener Auth 5-peran RBAC.
   - `src/contexts/DemoContext.tsx`: Pengelola state global **Bilingual `ID / EN`**, **Mode Deployment (`saas` vs `self_hosted`)**, **Multi-Tenant Blueprint (`k12`, `university`, `preschool`)**, **Preset Tema**, **Dark Mode**, dan **Guided Tour**.
   - `src/components/views/`: Halaman-halaman publik, Portal Siswa/Wali, Dokumentasi API (`/docs`), dan Admin CMS (`/admin`).
   - `src/components/admin/`: Panel Appearance Studio, RBAC 5 Peran & Kode Akses, Media/CDN/Backup, Rapor & Tiket, dan Developer Ops.
   - `src/data/seedData.ts`: Data awal white-label (`Wiyatax Global Academy`) dan daftar aset lokal.

2. **Serverless API (`api/`)**:
   - Berjalan di sisi server (Vercel Functions + Vite Dev Middleware lokal) sehingga rahasia server seperti `GEMINI_API_KEY` tidak pernah bocor ke browser.
   - Handler: `api/gemini/chat.ts`, `api/public-v1.ts`, `api/school-feed.ts`, `api/cdn-gateway.ts`, `api/health.ts`, `api/uptime.ts`, `api/cron-backup.ts`, `api/sitemap.ts`.

3. **Keamanan Database (`firestore.rules`)**:
   - Penegak kontrol akses ketat di server Firebase Firestore berdasarkan email Google terverifikasi dan role directory `user_roles`.

---

## 2. Menjalankan Proyek Secara Lokal

```bash
# 1. Pasang paket dependensi
npm install

# 2. Salin konfigurasi lingkungan (isi GEMINI_API_KEY di .env jika menguji chatbot AI)
cp .env.example .env

# 3. Jalankan server pengembangan (port 3000)
npm run dev
```

Buka **`http://localhost:3000`**. Endpoint `/api/*` otomatis aktif pada origin yang sama berkat adapter middleware di `vite.config.ts`.

---

## 3. Panduan Kustomisasi Cepat (White-Labeling)

### A. Mengubah Tema, Warna, Logo & Tata Letak Tanpa Coding
Login ke **`/admin`** sebagai Administrator → buka tab **Tema & Tampilan (`AppearanceThemePanel`)**:
- Klik preset instan (**SaaS Modern Crisp**, **Midnight Slate Dark**, **Warm Editorial Academic**, **Classic Campus Orange**, **Community Social Teal**).
- Sesuaikan warna primer/aksen, font pairing (`Plus Jakarta Sans`, `Instrument Serif`, dll.), teks hero, Custom CSS, atau ekspor/impor **XML Theme** untuk melihat perubahan pada **Live Preview**.

### B. Menambah atau Mengubah Blueprint Multi-Tenant
Buka `src/contexts/DemoContext.tsx` dan edit `TENANT_BLUEPRINTS` untuk menambahkan tenant khusus institusi/klien Anda beserta subdomain, label program/cohort, direktori dosen/guru, dan artikel awal.

### C. Menambahkan Halaman Publik Baru
1. Tambahkan route ID ke `RouteView` di `src/types.ts`.
2. Buat komponen view baru di `src/components/views/`.
3. Daftarkan path URL dan SEO metadata di `src/utils/seo.ts`.
4. Daftarkan rute pada `staticRoutes` di `api/sitemap.ts`.
5. Render view tersebut di `src/App.tsx` serta tambahkan tautan di `Header.tsx` atau `Footer.tsx`.

### D. Menambah Pengetahuan FAQ ke Asisten AI
Login ke **`/admin`** → tab **Pusat Bantuan (`help`)** → tambahkan pertanyaan & langkah dengan status **Terpublikasi**. Endpoint `/api/gemini/chat` secara otomatis mengindeks seluruh `help_articles` aktif dari Firestore.

---

## 4. Aturan Penting Sebelum Mengubah Kode

1. **Jangan beri awalan `VITE_` pada kunci rahasia backend**: `GEMINI_API_KEY` wajib tetap tanpa `VITE_` dan hanya dibaca di `api/`.
2. **Pertahankan Web Standard Fetch API pada `api/*.ts`**: Ekspor `export async function GET(request: Request)` / `POST(request: Request)` agar kompatibel langsung dengan Vercel dan Vite Dev Middleware.
3. **Sinkronkan perubahan schema dengan `firestore.rules`**: Setiap penambahan field baru di dokumen Firestore harus didaftarkan pada validator `firestore.rules`.
4. **Selalu gunakan `@google/genai`** dan baca output melalui `response.text` (properti, bukan metode).

---

## 5. Verifikasi Wajib Sebelum Commit / Deploy

```bash
npm run lint                                   # Validasi TypeScript & ESLint pada src/
npx tsc -p api/tsconfig.json --noEmit          # Validasi TypeScript serverless api/
npx eslint firestore.rules                     # Validasi sintaks & keamanan Firestore Rules
npm run build                                  # Uji build produksi Vite
```
