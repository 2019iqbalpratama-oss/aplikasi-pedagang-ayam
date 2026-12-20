-- ============================================================================
-- SKEMA POSTGRESQL — SISTEM PERDAGANGAN PEDAGANG AYAM
-- Kompatibel dengan Neon, Supabase, dan PostgreSQL lokal (idempotent)
-- ============================================================================

-- 1. Enum untuk Peran, Status Akun, dan Metode Pembayaran
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('admin', 'pedagang');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_status') THEN
        CREATE TYPE user_status AS ENUM ('aktif', 'nonaktif');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
        CREATE TYPE payment_method AS ENUM ('TUNAI', 'TRANSFER/QRIS', 'BON/HUTANG');
    END IF;
END
$$;

-- 2. Tabel Users (Admin Super & Pedagang)
CREATE TABLE IF NOT EXISTS users (
    id_user         VARCHAR(16) PRIMARY KEY,
    nama            VARCHAR(100) NOT NULL,
    role            user_role NOT NULL DEFAULT 'pedagang',
    pin             VARCHAR(16) NOT NULL,
    status          user_status NOT NULL DEFAULT 'aktif',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Master Item Ayam & Harga Pasar Aktif
CREATE TABLE IF NOT EXISTS chicken_items (
    id_item         VARCHAR(20) PRIMARY KEY,
    nama_item       VARCHAR(100) NOT NULL,
    kategori        VARCHAR(30) NOT NULL DEFAULT 'Potongan',
    satuan          VARCHAR(10) NOT NULL DEFAULT 'kg',
    harga_per_kg    INTEGER NOT NULL CHECK (harga_per_kg >= 0),
    urutan          SMALLINT NOT NULL DEFAULT 0,
    aktif           BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by      VARCHAR(16) REFERENCES users(id_user),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Riwayat Perubahan Harga Pasar Harian (Audit Log Admin Super)
CREATE TABLE IF NOT EXISTS price_history (
    id_log          BIGSERIAL PRIMARY KEY,
    id_item         VARCHAR(20) NOT NULL REFERENCES chicken_items(id_item),
    harga_lama      INTEGER NOT NULL,
    harga_baru      INTEGER NOT NULL,
    changed_by      VARCHAR(16) REFERENCES users(id_user),
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Transaksi Penjualan (Header Struk)
CREATE TABLE IF NOT EXISTS transactions (
    id_transaksi    VARCHAR(32) PRIMARY KEY,
    id_user         VARCHAR(16) NOT NULL REFERENCES users(id_user),
    metode_bayar    payment_method NOT NULL,
    nama_pembeli    VARCHAR(100) DEFAULT '',
    status_lunas    BOOLEAN NOT NULL DEFAULT TRUE,
    total_berat_kg  NUMERIC(10, 3) NOT NULL CHECK (total_berat_kg > 0),
    total_bayar     INTEGER NOT NULL CHECK (total_bayar >= 0),
    catatan         TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bon_nama_pembeli CHECK (
        metode_bayar <> 'BON/HUTANG' OR (nama_pembeli IS NOT NULL AND LENGTH(TRIM(nama_pembeli)) > 0)
    )
);

-- 6. Detail Item per Transaksi (Snapshot Harga saat Transaksi)
CREATE TABLE IF NOT EXISTS transaction_items (
    id_detail       BIGSERIAL PRIMARY KEY,
    id_transaksi    VARCHAR(32) NOT NULL REFERENCES transactions(id_transaksi) ON DELETE CASCADE,
    id_item         VARCHAR(20) NOT NULL REFERENCES chicken_items(id_item),
    nama_item_snap  VARCHAR(100) NOT NULL,
    harga_per_kg    INTEGER NOT NULL CHECK (harga_per_kg >= 0),
    berat_kg        NUMERIC(10, 3) NOT NULL CHECK (berat_kg > 0),
    subtotal        INTEGER NOT NULL CHECK (subtotal >= 0)
);

-- Index untuk performa query dashboard harian & filter pedagang
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (id_user, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_metode ON transactions (metode_bayar);
CREATE INDEX IF NOT EXISTS idx_tx_items_tx_id ON transaction_items (id_transaksi);
CREATE INDEX IF NOT EXISTS idx_price_history_item ON price_history (id_item, changed_at DESC);

-- ============================================================================
-- SEED DATA AWAL (Aman dijalankan berulang kali)
-- ============================================================================

INSERT INTO users (id_user, nama, role, pin, status) VALUES
    ('ADM-001', 'Admin Super Pasar', 'admin', '123456', 'aktif'),
    ('PDG-001', 'Musa', 'pedagang', '1234', 'aktif'),
    ('PDG-002', 'Hucen', 'pedagang', '1234', 'aktif'),
    ('PDG-003', 'Aldi', 'pedagang', '1234', 'aktif')
ON CONFLICT (id_user) DO NOTHING;

INSERT INTO chicken_items (id_item, nama_item, kategori, harga_per_kg, urutan, updated_by) VALUES
    ('ITM-AYAM', 'Ayam', 'Utuh', 34000, 1, 'ADM-001'),
    ('ITM-CEKER', 'Ceker', 'Potongan', 26000, 2, 'ADM-001'),
    ('ITM-KERONGKONGAN', 'Kerongkongan', 'Potongan', 20000, 3, 'ADM-001'),
    ('ITM-ATI-AMPELA', 'Ati Ampela', 'Jeroan', 30000, 4, 'ADM-001'),
    ('ITM-KEPALA', 'Kepala', 'Potongan', 22000, 5, 'ADM-001'),
    ('ITM-PAHA-UTUH', 'Paha Utuh', 'Potongan', 38000, 6, 'ADM-001'),
    ('ITM-FILLET', 'Fillet', 'Fillet', 48000, 7, 'ADM-001')
ON CONFLICT (id_item) DO NOTHING;
