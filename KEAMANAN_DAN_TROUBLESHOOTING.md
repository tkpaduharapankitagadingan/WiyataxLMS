# Security Architecture, RBAC & Troubleshooting — WiyataxLMS

Dokumen ini menjelaskan arsitektur perlindungan data di **WiyataxLMS** (baik pada mode Self-Hosted maupun Multi-Tenant SaaS Cloud) serta solusi cepat atas kendala teknis yang umum ditemui saat pengembangan maupun produksi.

---

## 1. Arsitektur Keamanan Portal

### A. 5-Peran RBAC Berbasis Email Terverifikasi
Hak akses tidak pernah dipercaya dari `localStorage` atau klaim klien mentah. Penentuan peran dievaluasi di dua lapis (UI + `firestore.rules` di server Firebase):

1. **`admin` (Institution Director / Super Admin)**: Akses penuh termasuk manajemen pengguna di `user_roles`, pengaturan tema CSS/XML (`theme_configs`), penerbitan API Key (`api_keys`), konfigurasi CDN/Google Drive, log audit, dan seluruh modul CMS.
2. **`teacher` (Faculty / Instructor)**: Mengelola artikel berita/blog, FAQ, kalender akademik, unduhan media, tiket bantuan, verifikasi admisi, dan **rapor / evaluasi siswa (`student_reports`)**.
3. **`staff` (Registrar / Administrative Staff)**: Mengelola pendaftar admisi (`ppdb_registrations`), membalas tiket bantuan, galeri, serta agenda/unduhan. **Dibatasi** agar tidak dapat mengubah nilai rapor siswa maupun mempromosikan peran admin.
4. **`parent` (Guardian)** & **`student` (Student)**: Hanya dapat membaca konten publik serta **rapor miliknya sendiri** di `/portal` (melalui Google Sign-In terverifikasi yang cocok pada `parentEmails`/`studentEmail` atau melalui **Kode Akses Unik** pada `portal_passes`).

### B. Pagar Pengaman Asisten AI (`/api/gemini/chat`)
Asisten AI (`gemini-3.1-flash-lite`) menerapkan dua lapis *guardrails*:
1. **Validasi Pra-Filter Server**: Membatasi panjang prompt (maks 1.200 karakter), riwayat chat (maks 12 giliran), dan langsung menolak pola serangan (`SQL injection`, `<script>`, *prompt injection*, perintah `rm -rf` / *reinstall server*, atau permintaan membocorkan `.env` / *API key*).
2. **System Instruction Tergrounding**: Model hanya menjawab berdasarkan basis pengetahuan publik institusi (admisi, portal, berita, FAQ, kalender, unduhan & Open REST API) serta menolak sopan topik di luar konteks atau ekstraksi PII siswa/admin.

### C. Pembatasan Host CDN & Google Drive Workspace Lock
- Admin dapat mengaktifkan **Workspace Domain Lock** pada konfigurasi CDN Google Drive agar hanya akun Workspace domain institusi yang diizinkan mengunggah aset resmi.
- Endpoint `/api/cdn-gateway` hanya meneruskan URL HTTPS dari whitelist terpercaya (*Firebase Storage, Google Drive, Cloudinary, AWS S3, Cloudflare R2*) sehingga terlindungi dari penyalahgunaan *SSRF* / *open proxy*.

---

## 2. Daftar Masalah Umum & Solusinya (Troubleshooting)

### 1. Klik "Sign in with Google" di `/admin` menutup atau muncul `auth/unauthorized-domain`
- **Penyebab:** Hostname tempat aplikasi berjalan (misal domain preview Vercel baru atau custom domain institusi) belum ditambahkan di Firebase Authentication.
- **Solusi:** Buka **Firebase Console → Authentication → Settings → Authorized domains** → tambahkan domain persis tanpa `https://`. UI juga menyediakan tombol fallback **Sign in via Page Redirect** bila pop-up diblokir iframe/browser.

### 2. Error `Missing or insufficient permissions` saat menyimpan di CMS
- **Penyebab A:** Akun Google belum terdaftar pada koleksi `user_roles` sebagai `admin` / `teacher` / `staff` berstatus `active`.
- **Penyebab B:** Payload melebihi batasan panjang string atau menyertakan field baru yang belum masuk allowlist `firestore.rules`.
- **Solusi:** Tambahkan peran akun melalui **Admin CMS → 5 Roles & Codes**, atau perbarui serta deploy ulang `firestore.rules` (`firebase deploy --only firestore:rules`).

### 3. Asisten AI mengembalikan HTTP 503 (`GEMINI_API_KEY belum terpasang`)
- **Penyebab:** Variabel lingkungan `GEMINI_API_KEY` belum diisi di file `.env` lokal atau di Vercel Environment Variables.
- **Solusi:** Tambahkan `GEMINI_API_KEY` di dashboard Vercel / `.env` lalu restart server atau redeploy. Tanpa kunci AI, tab FAQ statis dan Tiket Dukungan tetap beroperasi penuh 100%.

### 4. Asisten AI mengembalikan HTTP 429 (*Resource Exhausted*)
- **Penyebab:** Kuota sementara atau rate limit API Key sedang tercapai.
- **Solusi:** Tunggu beberapa detik dan tekan **Coba Lagi / Retry**. Untuk trafik skala SaaS tinggi, gunakan kunci API Google AI Studio dengan tier berbayar.

### 5. Halaman Profil menampilkan kartu alamat statis alih-alih Google Maps interaktif
- **Penyebab:** `VITE_GOOGLE_MAPS_API_KEY` kosong atau dibatasi referer-nya. Aplikasi sengaja menyediakan **fallback kartu alamat & tombol rute Google Maps** agar tidak menampilkan layar error.
- **Solusi:** Pasang `VITE_GOOGLE_MAPS_API_KEY` dan daftarkan HTTP Referrer domain produksi Anda di Google Cloud Console.

### 6. Refresh rute SPA seperti `/docs` atau `/berita/...` menghasilkan 404 di Vercel
- **Penyebab:** Aturan `rewrites` di `vercel.json` belum mengarahkan rute non-API ke `/index.html`.
- **Solusi:** Pastikan `vercel.json` mempertahankan rewrite `/((?!api/|_vercel/|__/|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|sw\\.js|workbox-).*)` → `/index.html`.
