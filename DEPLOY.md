# Panduan Deploy — Sistem Dagang Ayam (Vercel Fullstack + Neon/Supabase)

Proyek ini sudah dikonfigurasi agar **Frontend (React + Vite)** dan **Backend (Express API via Vercel Serverless Function)** berjalan bersamaan dalam **satu project Vercel** — tanpa perlu Render dan tanpa kartu kredit.

- **Frontend + API (`/api/*`)**: **Vercel** (`api/index.js` -> `backend/server.js`)
- **Database PostgreSQL**: **Neon** atau **Supabase** (`backend/schema.sql`)

---

## 1. Push Proyek ke GitHub

File sensitif (`.env`, `backend/.env`, `node_modules/`, `dist/`) otomatis diabaikan oleh `.gitignore`.

```bash
git init
git add .
git commit -m "chore: configure Vercel serverless fullstack deploy"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<NAMA-REPO>.git
git push -u origin main
```

---

## 2. Buat Database PostgreSQL & Import `backend/schema.sql` (Neon / Supabase)

### Opsi A — Neon (Direkomendasikan)
1. Login ke [neon.tech](https://neon.tech) lalu buat project baru (misal: `sistem-dagang-ayam`).
2. Buka menu **SQL Editor** di dashboard Neon.
3. Jalankan SQL berikut:
   - **Database baru:** Salin seluruh isi file `backend/schema.sql` lalu klik **Run**.
   - **Database lama (sudah pernah menjalankan `schema.sql` sebelumnya):** Salin seluruh isi file `backend/migration_v2.sql` lalu klik **Run** (aman & idempotent dengan `IF NOT EXISTS`, menambahkan fitur gram acak/nominal, Ati Ampela `pcs`, harga khusus per user, QRIS, serta akun `SYR-001`).
4. Buka menu **Connection Details** dan salin **Connection String** (contoh: `postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`).

### Opsi B — Supabase
1. Login ke [supabase.com](https://supabase.com) lalu buat project baru.
2. Buka menu **SQL Editor** -> **New Query**, tempel seluruh isi `backend/schema.sql`, lalu klik **Run**.
3. Buka **Connect** / **Project Settings -> Database**, lalu salin **URI Connection String** (gunakan mode **Transaction/Session Pooler**).

---

## 3. Deploy Fullstack (Frontend + Backend) di Vercel

1. Login ke [vercel.com](https://vercel.com) -> **Add New... -> Project**.
2. Import repository GitHub proyek ini.
3. Biarkan pengaturan build default:
   - **Root Directory**: `./` (root proyek)
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Tambahkan **Environment Variable** di Vercel:
   | Key | Value |
   | :--- | :--- |
   | `DATABASE_URL` | Connection string PostgreSQL dari Neon / Supabase |
   > **Catatan:**
   > - **Tidak perlu mengisi `VITE_API_URL`** — saat kosong di production, frontend otomatis memanggil `/api` di domain Vercel yang sama (bebas CORS).
   > - **Tidak perlu mengisi `FRONTEND_URL`** — backend otomatis mengizinkan origin dari domain Vercel sendiri.
5. Klik **Deploy** dan tunggu hingga selesai.

---

## 4. Uji Coba Setelah Deploy

Buka URL Vercel Anda di browser:
- Aplikasi utama: `https://<nama-proyek>.vercel.app`
- Cek server API hidup: `https://<nama-proyek>.vercel.app/api/health` -> harus mengembalikan `{"status":"ok","timestamp":"..."}`
- Cek koneksi database Neon/Supabase: `https://<nama-proyek>.vercel.app/api/health/db` -> harus mengembalikan `{"status":"ok","database":"connected",...}`

---

## Akun Default (Dari `backend/schema.sql`)

| ID User | Nama | Peran | PIN |
| :--- | :--- | :--- | :--- |
| `ADM-001` | Admin Super Pasar | `admin` | `123456` |
| `PDG-001` | Musa | `pedagang` | `1234` |
| `PDG-002` | Hucen | `pedagang` | `1234` |
| `PDG-003` | Aldi | `pedagang` | `1234` |
| `SYR-001` | Toko Sayuran | `sayuran` | `123456` |
