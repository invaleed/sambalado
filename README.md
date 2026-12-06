# Application Observability Coverage Dashboard (Full-Stack On-Premises)

Aplikasi web full-stack (**Node.js + Express + SQLite** & **React + Vite + Tailwind CSS** dalam mode gelap) yang terintegrasi langsung dengan skema **127 aplikasi**, komponen **O-0 (`Server`, `DB`, `Network`) s/d O-3**, status **Blind (`SUM = 0`)**, **Policy SLA Compliance**, **Onboarding Aging**, serta **Import/Export Excel (`.xlsx`)**.

## Struktur Folder
- `backend/` — REST API Express, autentikasi & RBAC (`src/auth.js`), engine perhitungan status & SLA (`src/logic.js`), database SQLite otomatis ter-seed (`data/seed_data.json`), serta endpoint sinkronisasi Excel (`/api/excel/import` & `/api/excel/export`).
- `frontend/` — Antarmuka React + Tailwind CSS (Dark Mode) dengan login berbasis role (**Admin** vs **Non-Admin/Viewer**) dan 6 modul utama:
  1. **Management Dashboard:** 8 KPI utama, distribusi status (`Blind` s/d `O-3`), kepatuhan SLA per Domain, matriks Criticality, performa tim PIC, bottleneck 10 komponen, Priority Watchlist, utilisasi tool, dan tren bulanan.
  2. **Data Input & Matrix:** Toggle cepat `0` / `1` per komponen, tambah/edit/hapus aplikasi beserta assignment tool (khusus Admin; mode Read-Only untuk Non-Admin).
  3. **Monitor Links:** Hyperlink langsung per komponen ke dashboard SolarWinds, OpenSearch, Datadog, atau Splunk (aktif otomatis saat nilai = `1`).
  4. **Onboarding Tracker:** Pelacakan progres onboarding (`Overdue`, `Due Soon (≤7d)`, `On Track`, `Completed`) serta tambah/edit/hapus task untuk Admin.
  5. **SLA Policy & URLs:** Pengaturan target minimum per Criticality dan Base URL masing-masing tool monitoring (hanya dapat diubah oleh Admin).
  6. **Management Console (Admin Only):** Manajemen aplikasi (CRUD + Bulk Update & Bulk Delete), manajemen onboarding task, manajemen akun user & hak akses (`Admin` vs `Non-Admin`), audit log aktivitas, serta import/backup JSON & Excel.

## Akun Default (Siap Pakai)
- **Admin (Full Access & Management Console):** `admin` / `admin123`
- **Non-Admin / Viewer (Read-Only & Export Excel):** `viewer` / `viewer123`

> Segera ubah password default melalui ikon kunci di header atau melalui **Management Console → User & Hak Akses** setelah login pertama kali.

## Cara Menjalankan

### Opsi 1: Menggunakan Docker Compose (Produksi / On-Prem VPS)
```bash
docker compose up -d --build
```
Akses dashboard di `http://localhost:8080`.

### Opsi 2: Menjalankan Secara Lokal (Development)
1. **Jalankan Backend (Port 4000):**
   ```bash
   cd backend
   npm install
   npm start
   ```
2. **Jalankan Frontend (Port 5173):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Buka `http://localhost:5173` di browser.

### Opsi 3: Deploy Full-Stack ke Vercel (Serverless + Turso Cloud DB)
Project ini sudah dilengkapi `vercel.json` dan entrypoint serverless `api/index.js`, serta adapter database dual-mode (`backend/src/db.js`):
- **Lokal / Docker** (tanpa `TURSO_DATABASE_URL`): otomatis menggunakan file SQLite lokal `backend/data/observability.db`.
- **Vercel** (dengan `TURSO_DATABASE_URL`): otomatis terhubung ke Turso Cloud (`@libsql/client/web`) dan melakukan auto-seed pada request pertama.

Langkah deploy ke Vercel:
1. Buat database gratis di [Turso](https://turso.tech/) lalu salin `TURSO_DATABASE_URL` (`libsql://...`) dan `TURSO_AUTH_TOKEN`.
2. Push repository ini ke GitHub/GitLab/Bitbucket, lalu import project di **Vercel Dashboard** (biarkan Root Directory di root repo `.`).
3. Tambahkan **Environment Variables** di Vercel Project Settings (lihat `.env.example`):
   - `AUTH_SECRET`: string acak minimal 32 karakter (wajib agar sesi login tetap valid di serverless).
   - `TURSO_DATABASE_URL`: URL database Turso Anda.
   - `TURSO_AUTH_TOKEN`: token autentikasi Turso Anda.
4. Klik **Deploy**. Vercel akan mem-build `frontend/dist` sebagai static site dan menjalankan seluruh `/api/*` melalui `api/index.js`.
"# sambalado" 
