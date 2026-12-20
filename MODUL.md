# MODUL.md — Dokumentasi Teknis Sistem Perdagangan Pedagang Ayam

## 1. Ringkasan Sistem & Arsitektur

**Sistem Dagang Ayam** adalah aplikasi web **mobile-first (PWA / Responsive Mobile)** yang dirancang agar pedagang ayam di pasar tradisional maupun agen dapat mencatat penjualan harian **hanya dengan satu tangan** di layar HP.

### Stack Teknologi
- **Frontend (Aktif):** React 19 + Vite 6 + Tailwind CSS v4 + Lucide Icons
- **Penyimpanan Fase 1 (Aktif):** `localStorage` + State JSON terstruktur (siap bekerja offline / koneksi pasar yang tidak stabil)
- **PWA Ready:** `public/manifest.json`, `public/sw.js`, dan `public/icon.svg` untuk instalasi ke *Home Screen* HP
- **Target Produksi Fase 2 (Siap Migrasi):** Node.js (Express / Fastify) + PostgreSQL + JWT Auth

```mermaid
flowchart LR
  subgraph Client["HP Pedagang & Admin (React + Vite PWA)"]
    UI["KasirMobile / RiwayatPedagang / AdminDashboard"]
    Store["App State + LocalStorage Adapter"]
    Math["Decimal-Safe Calc (Integer Gram Scaling)"]
  end

  subgraph Backend["Target Produksi (Fase 2)"]
    API["Node.js + Express REST API"]
    DB[("PostgreSQL Database")]
  end

  UI --> Math --> Store
  Store -. "Migrasi API (fetch / React Query)" .-> API --> DB
```

---

## 2. Struktur File & Tanggung Jawab Modul

```text
Sistem Dagang Ayam/
├── MODUL.md                           # Dokumentasi arsitektur & skema DB PostgreSQL
├── index.html                         # Entry HTML + meta viewport mobile & PWA
├── public/
│   ├── manifest.json                  # Manifest PWA (installable di Android/iOS)
│   ├── sw.js                          # Service Worker dasar untuk cache shell
│   └── icon.svg                       # Ikon aplikasi
└── src/
    ├── main.jsx                       # Bootstrap React + registrasi Service Worker
    ├── index.css                      # Konfigurasi Tailwind v4 & utilitas touch-friendly
    ├── data/
    │   └── mockData.js                # Seed data user, daftar item ayam, harga/kg, riwayat awal, & helper perhitungan presisi
    ├── components/
    │   ├── LoginModal.jsx             # Login cepat pakai ID User + PIN (4–6 digit) + keypad sentuh
    │   ├── KasirMobile.jsx            # Layar utama kasir 1 halaman (input kg desimal + sticky bottom bar)
    │   ├── RiwayatPedagang.jsx        # Riwayat transaksi hari ini + generator struk teks & Share ke WhatsApp
    │   └── AdminDashboard.jsx         # Dashboard Admin Super (omzet real-time, tabel per ID, harga harian, tambah/toggle user)
    └── App.jsx                        # State management utama, persistensi localStorage, dan routing peran
```

---

## 3. Sistem ID User, Peran, & Hak Akses

| ID User | Nama / Lapak | Peran | PIN Default | Status | Hak Akses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ADM-001` | Admin Super Pasar | `admin` | `123456` | Aktif | Melihat seluruh transaksi semua pedagang, memantau omzet & berat gabungan, mengubah harga pasar harian/kg (sinkron langsung ke semua kasir), menambah pedagang baru (auto-generate `PDG-004`, `PDG-005`, ...), mengaktifkan/menonaktifkan akun pedagang. |
| `PDG-001` | Musa | `pedagang` | `1234` | Aktif | Mengoperasikan layar kasir HP, mencatat transaksi (`TUNAI`, `TRANSFER/QRIS`, `BON/HUTANG`), melihat riwayat transaksi pribadi hari ini, dan mengirim struk ke WhatsApp. |
| `PDG-002` | Hucen | `pedagang` | `1234` | Aktif | Sama dengan `PDG-001`, terisolasi berdasarkan `id_user`. |
| `PDG-003` | Aldi | `pedagang` | `1234` | Aktif | Sama dengan `PDG-001`, terisolasi berdasarkan `id_user`. |

> **Aturan Keamanan & Operasional:**
> - Akun dengan `status: "nonaktif"` otomatis ditolak saat login dan tidak bisa mencatat transaksi baru, namun seluruh data transaksi historisnya tetap tersimpan untuk audit Admin Super.
> - Setiap transaksi otomatis menyematkan `id_user`, `nama_pedagang`, `timestamp` (ISO-8601), dan snapshot `harga_per_kg` saat transaksi terjadi (sehingga perubahan harga besok tidak mengubah histori omzet sebelumnya).

---

## 4. Prinsip UX Mobile-First & Perhitungan Akurat

1. **Ramah Jempol (One-Handed Operation):**
   - Semua tombol interaktif utama memiliki tinggi minimal `48px` (`min-h-12` / `h-12`).
   - Input berat mendukung tombol cepat `-` / `+` (kelipatan `0.5 kg` atau `0.25 kg` via ketik langsung) dengan `inputMode="decimal"`.
   - *Sticky Bottom Bar* menampilkan Total Berat (kg), Total Bayar (Rp), pilihan metode bayar (`TUNAI`, `TRANSFER/QRIS`, `BON/HUTANG`), dan tombol besar **`SIMPAN TRANSAKSI`**.
2. **Bebas Bug Floating-Point (`0.1 + 0.2 !== 0.3`):**
   - Semua operasi penjumlahan berat dikonversi ke **integer gram** (`Math.round(kg * 1000)`), dijumlahkan dalam bilangan bulat, lalu dikembalikan ke kg (`totalGram / 1000`).
   - Perhitungan subtotal item menggunakan rumus: `Math.round((gram * hargaPerKg) / 1000)` sehingga hasilnya selalu bilangan bulat Rupiah yang akurat.
   - Format mata uang menggunakan standar Indonesia: `Rp 34.000` (tanpa desimal sen yang membingungkan di pasar).

---

## 5. Skema Database PostgreSQL (Versi Produksi)

Skema berikut disiapkan untuk migrasi langsung ke backend **Node.js / Express + PostgreSQL**. Menggunakan tipe `NUMERIC` / `INTEGER` untuk menghindari kesalahan pembulatan *floating-point* di level database.

```sql
-- ============================================================================
-- SKEMA POSTGRESQL — SISTEM PERDAGANGAN PEDAGANG AYAM
-- ============================================================================

-- 1. Enum untuk Peran, Status Akun, dan Metode Pembayaran
CREATE TYPE user_role AS ENUM ('admin', 'pedagang');
CREATE TYPE user_status AS ENUM ('aktif', 'nonaktif');
CREATE TYPE payment_method AS ENUM ('TUNAI', 'TRANSFER/QRIS', 'BON/HUTANG');

-- 2. Tabel Users (Admin Super & Pedagang)
CREATE TABLE users (
    id_user         VARCHAR(16) PRIMARY KEY,            -- contoh: 'ADM-001', 'PDG-001', 'PDG-002'
    nama            VARCHAR(100) NOT NULL,              -- contoh: 'Lapak Budi'
    role            user_role NOT NULL DEFAULT 'pedagang',
    pin_hash        TEXT NOT NULL,                      -- bcrypt / argon2 hash dari PIN 4-6 digit
    status          user_status NOT NULL DEFAULT 'aktif',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sequence untuk auto-generate ID Pedagang ('PDG-001', 'PDG-002', ...)
CREATE SEQUENCE pedagang_id_seq START WITH 1 INCREMENT BY 1;

-- 3. Tabel Master Item Ayam & Harga Pasar Aktif
CREATE TABLE chicken_items (
    id_item         VARCHAR(20) PRIMARY KEY,            -- contoh: 'ITM-BROILER', 'ITM-DADA'
    nama_item       VARCHAR(100) NOT NULL,
    satuan          VARCHAR(10) NOT NULL DEFAULT 'kg',
    harga_per_kg    INTEGER NOT NULL CHECK (harga_per_kg >= 0), -- dalam Rupiah bulat
    urutan          SMALLINT NOT NULL DEFAULT 0,
    aktif           BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by      VARCHAR(16) REFERENCES users(id_user),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Riwayat Perubahan Harga Pasar Harian (Audit Log Admin Super)
CREATE TABLE price_history (
    id_log          BIGSERIAL PRIMARY KEY,
    id_item         VARCHAR(20) NOT NULL REFERENCES chicken_items(id_item),
    harga_lama      INTEGER NOT NULL,
    harga_baru      INTEGER NOT NULL,
    changed_by      VARCHAR(16) NOT NULL REFERENCES users(id_user),
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Transaksi Penjualan (Header Struk)
CREATE TABLE transactions (
    id_transaksi    VARCHAR(32) PRIMARY KEY,            -- contoh: 'TRX-20261220-0001'
    id_user         VARCHAR(16) NOT NULL REFERENCES users(id_user),
    metode_bayar    payment_method NOT NULL,
    nama_pembeli    VARCHAR(100),                       -- wajib terisi jika metode_bayar = 'BON/HUTANG'
    status_lunas    BOOLEAN NOT NULL DEFAULT TRUE,      -- FALSE jika BON belum dibayar
    total_berat_kg  NUMERIC(10, 3) NOT NULL CHECK (total_berat_kg > 0),
    total_bayar     INTEGER NOT NULL CHECK (total_bayar >= 0),
    catatan         TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bon_nama_pembeli CHECK (
        metode_bayar <> 'BON/HUTANG' OR (nama_pembeli IS NOT NULL AND LENGTH(TRIM(nama_pembeli)) > 0)
    )
);

-- 6. Detail Item per Transaksi (Snapshot Harga saat Transaksi)
CREATE TABLE transaction_items (
    id_detail       BIGSERIAL PRIMARY KEY,
    id_transaksi    VARCHAR(32) NOT NULL REFERENCES transactions(id_transaksi) ON DELETE CASCADE,
    id_item         VARCHAR(20) NOT NULL REFERENCES chicken_items(id_item),
    nama_item_snap  VARCHAR(100) NOT NULL,              -- snapshot nama item saat transaksi
    harga_per_kg    INTEGER NOT NULL CHECK (harga_per_kg >= 0), -- snapshot harga/kg saat transaksi
    berat_kg        NUMERIC(10, 3) NOT NULL CHECK (berat_kg > 0),
    subtotal        INTEGER NOT NULL CHECK (subtotal >= 0)
);

-- Index untuk performa query dashboard harian & filter pedagang
CREATE INDEX idx_transactions_user_date ON transactions (id_user, created_at DESC);
CREATE INDEX idx_transactions_created_at ON transactions (created_at DESC);
CREATE INDEX idx_transactions_metode ON transactions (metode_bayar);
CREATE INDEX idx_tx_items_tx_id ON transaction_items (id_transaksi);
CREATE INDEX idx_price_history_item ON price_history (id_item, changed_at DESC);
```

### Contoh Query Ringkasan Admin Super (Real-Time Harian)

```sql
SELECT
    u.id_user,
    u.nama,
    u.status,
    COUNT(t.id_transaksi) AS jumlah_transaksi,
    COALESCE(SUM(t.total_berat_kg), 0) AS total_kg,
    COALESCE(SUM(t.total_bayar), 0) AS total_rupiah,
    COALESCE(SUM(t.total_bayar) FILTER (WHERE t.metode_bayar = 'TUNAI'), 0) AS omzet_tunai,
    COALESCE(SUM(t.total_bayar) FILTER (WHERE t.metode_bayar = 'TRANSFER/QRIS'), 0) AS omzet_transfer,
    COALESCE(SUM(t.total_bayar) FILTER (WHERE t.metode_bayar = 'BON/HUTANG'), 0) AS omzet_bon
FROM users u
LEFT JOIN transactions t
    ON t.id_user = u.id_user
    AND t.created_at >= DATE_TRUNC('day', NOW())
WHERE u.role = 'pedagang'
GROUP BY u.id_user, u.nama, u.status
ORDER BY u.id_user ASC;
```

---

## 6. Rancangan REST API (Node.js / Express — Fase 2)

| Method | Endpoint | Peran | Fungsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Semua | Verifikasi `id_user` + `pin`, kembalikan JWT & profil user aktif. |
| `GET` | `/api/items` | Semua | Ambil daftar item ayam dan harga pasar aktif per kg. |
| `PUT` | `/api/admin/items/prices` | Admin | Update massal harga/kg harian + catat ke `price_history`. |
| `GET` | `/api/transactions/today` | Pedagang/Admin | Pedagang menerima transaksi miliknya hari ini; Admin menerima seluruh transaksi. |
| `POST` | `/api/transactions` | Pedagang | Simpan transaksi baru (`id_user` diambil dari token, hitung ulang subtotal di server). |
| `PATCH` | `/api/transactions/:id/settle` | Pedagang/Admin | Tandai transaksi `BON/HUTANG` menjadi lunas. |
| `GET` | `/api/admin/users` | Admin | Daftar semua akun pedagang + agregasi omzet & kg hari ini. |
| `POST` | `/api/admin/users` | Admin | Tambah pedagang baru dengan auto-ID `PDG-XXX` dan PIN awal. |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Aktifkan / nonaktifkan akun pedagang. |

---

## 7. Penyimpanan `localStorage` (Fase 1)

Kunci penyimpanan lokal yang digunakan:
- `sda_users_v2`: Array JSON daftar user (`ADM-001`, `PDG-001` Musa, `PDG-002` Hucen, `PDG-003` Aldi, dst.)
- `sda_items_v2`: Array JSON daftar item khusus (`Ayam`, `Ceker`, `Kerongkongan`, `Ati Ampela`, `Kepala`, `Paha Utuh`, `Fillet`) dan harga/kg saat ini
- `sda_transactions_v2`: Array JSON seluruh riwayat transaksi
- `sda_active_user_id_v2`: ID user yang sedang login (persisten saat refresh halaman)
