# Panduan Deploy — Sistem Dagang Ayam

Proyek ini terdiri dari:
- **Frontend (React + Vite)** di folder root -> deploy ke **Vercel**
- **Backend (Node.js + Express)** di folder `backend/` -> deploy ke **Render**
- **Database (PostgreSQL)** dengan skema `backend/schema.sql` -> host di **Neon** atau **Supabase**

---

## 1. Push Proyek ke GitHub

Pastikan file sensitif (`.env`, `backend/.env`, `node_modules/`, `dist/`) sudah otomatis diabaikan oleh `.gitignore`.

```bash
git init
git add .
git commit -m "chore: prepare app for Neon/Supabase, Render, and Vercel deploy"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<NAMA-REPO>.git
git push -u origin main
```

---

## 2. Buat Database PostgreSQL & Import `backend/schema.sql` (Neon / Supabase)

### Opsi A — Neon (Direkomendasikan)
1. Login ke [neon.tech](https://neon.tech) lalu buat project baru (misal: `sistem-dagang-ayam`).
2. Buka menu **SQL Editor** di dashboard Neon.
3. Salin seluruh isi file `backend/schema.sql` lalu klik **Run** (aman dijalankan berulang kali, otomatis membuat tabel, indeks, serta seed akun `ADM-001`, `PDG-001`–`PDG-003`, dan 7 item ayam).
4. Buka menu **Connection Details** dan salin **Connection String** (contoh: `postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`).

### Opsi B — Supabase
1. Login ke [supabase.com](https://supabase.com) lalu buat project baru.
2. Buka menu **SQL Editor** -> **New Query**, tempel seluruh isi `backend/schema.sql`, lalu klik **Run**.
3. Buka **Connect** / **Project Settings -> Database**, salin **URI Connection String** (disarankan mode **Transaction/Session Pooler** jika menggunakan IPv4 di Render).

---

## 3. Deploy Backend di Render

1. Login ke [render.com](https://render.com) -> **New +** -> **Web Service**.
2. Hubungkan repository GitHub proyek ini.
3. Isi konfigurasi berikut:
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Tambahkan **Environment Variables** di Render:
   | Key | Value |
   | :--- | :--- |
   | `DATABASE_URL` | Connection string PostgreSQL dari Neon / Supabase |
   | `FRONTEND_URL` | `http://localhost:5173` *(nanti perbarui dengan URL Vercel setelah langkah 4)* |
   > **Catatan:** Tidak perlu mengisi `PORT` secara manual karena Render otomatis menyediakannya via `process.env.PORT`.
5. Klik **Create Web Service** dan tunggu status menjadi **Live**.
6. Uji endpoint berikut di browser untuk memastikan server & database terhubung:
   - `https://<nama-service-render>.onrender.com/api/health` -> harus mengembalikan `{"status":"ok","timestamp":"..."}`
   - `https://<nama-service-render>.onrender.com/api/health/db` -> harus mengembalikan `{"status":"ok","database":"connected",...}`

---

## 4. Deploy Frontend di Vercel

1. Login ke [vercel.com](https://vercel.com) -> **Add New... -> Project**.
2. Import repository GitHub yang sama.
3. Biarkan **Root Directory** di root proyek (`./`), **Framework Preset**: `Vite`, **Build Command**: `npm run build`, **Output Directory**: `dist`.
4. Tambahkan **Environment Variable**:
   | Key | Value |
   | :--- | :--- |
   | `VITE_API_URL` | `https://<nama-service-render>.onrender.com/api` |
   > Pastikan diakhiri `/api` tanpa slash penutup ganda.
5. Klik **Deploy** dan salin URL produksi Vercel (contoh: `https://sistem-dagang-ayam.vercel.app`).

---

## 5. Finalisasi CORS di Render

1. Kembali ke dashboard **Render** -> service backend Anda -> tab **Environment**.
2. Ubah nilai `FRONTEND_URL` menjadi URL produksi Vercel Anda (contoh: `https://sistem-dagang-ayam.vercel.app`).
   - Jika punya lebih dari satu domain frontend, pisahkan dengan koma: `https://app.vercel.app,https://custom-domain.com`.
3. Simpan perubahan (Render akan otomatis redeploy sebentar).

---

## Akun Default (Dari `backend/schema.sql`)

| ID User | Nama | Peran | PIN |
| :--- | :--- | :--- | :--- |
| `ADM-001` | Admin Super Pasar | `admin` | `123456` |
| `PDG-001` | Musa | `pedagang` | `1234` |
| `PDG-002` | Hucen | `pedagang` | `1234` |
| `PDG-003` | Aldi | `pedagang` | `1234` |
