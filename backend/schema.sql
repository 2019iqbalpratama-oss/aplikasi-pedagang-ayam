-- ============================================================================
-- SKEMA POSTGRESQL — KEUANGAN H.KOMENG (V3)
-- Kompatibel dengan Neon, Supabase, dan PostgreSQL lokal (idempotent)
-- ============================================================================

-- 1. Enum untuk Peran, Status Akun, dan Metode Pembayaran
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('admin', 'pedagang', 'sayuran');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_status') THEN
        CREATE TYPE user_status AS ENUM ('aktif', 'nonaktif');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
        CREATE TYPE payment_method AS ENUM ('TUNAI', 'QRIS', 'TRANSFER/QRIS', 'BON/HUTANG');
    END IF;
END
$$;

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'sayuran';
ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'QRIS';

-- 2. Tabel Users (Admin Super, Pedagang Ayam, & Toko Sayuran)
CREATE TABLE IF NOT EXISTS users (
    id_user              VARCHAR(16) PRIMARY KEY,
    nama                 VARCHAR(100) NOT NULL,
    role                 user_role NOT NULL DEFAULT 'pedagang',
    pin                  VARCHAR(16) NOT NULL,
    status               user_status NOT NULL DEFAULT 'aktif',
    custom_price_per_kg  INTEGER DEFAULT NULL CHECK (custom_price_per_kg IS NULL OR custom_price_per_kg >= 0),
    custom_price_per_pcs INTEGER DEFAULT NULL CHECK (custom_price_per_pcs IS NULL OR custom_price_per_pcs >= 0),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

-- 5. Tabel Transaksi Penjualan (Header Struk — Ayam & Sayuran + Jejak Audit Void)
CREATE TABLE IF NOT EXISTS transactions (
    id_transaksi    VARCHAR(32) PRIMARY KEY,
    id_user         VARCHAR(16) NOT NULL REFERENCES users(id_user),
    item_type       VARCHAR(20) NOT NULL DEFAULT 'ayam',
    metode_bayar    payment_method NOT NULL,
    nama_pembeli    VARCHAR(100) DEFAULT '',
    status_lunas    BOOLEAN NOT NULL DEFAULT TRUE,
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'VOID')),
    void_reason     TEXT DEFAULT NULL,
    voided_at       TIMESTAMPTZ DEFAULT NULL,
    voided_by       VARCHAR(16) DEFAULT NULL REFERENCES users(id_user),
    total_berat_kg  NUMERIC(10, 3) DEFAULT 0 CHECK (total_berat_kg IS NULL OR total_berat_kg >= 0),
    total_pcs       INTEGER NOT NULL DEFAULT 0 CHECK (total_pcs >= 0),
    total_bayar     INTEGER NOT NULL CHECK (total_bayar >= 0),
    catatan         TEXT DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bon_nama_pembeli CHECK (
        metode_bayar <> 'BON/HUTANG' OR (nama_pembeli IS NOT NULL AND LENGTH(TRIM(nama_pembeli)) > 0)
    )
);

-- 6. Detail Item per Transaksi (Snapshot Harga, Gram/Kg/Pcs, & Mode Input)
CREATE TABLE IF NOT EXISTS transaction_items (
    id_detail       BIGSERIAL PRIMARY KEY,
    id_transaksi    VARCHAR(32) NOT NULL REFERENCES transactions(id_transaksi) ON DELETE CASCADE,
    id_item         VARCHAR(20) NOT NULL REFERENCES chicken_items(id_item),
    nama_item_snap  VARCHAR(100) NOT NULL,
    satuan          VARCHAR(10) NOT NULL DEFAULT 'kg',
    harga_per_kg    INTEGER NOT NULL CHECK (harga_per_kg >= 0),
    berat_kg        NUMERIC(10, 3) DEFAULT 0 CHECK (berat_kg IS NULL OR berat_kg >= 0),
    berat_gram      INTEGER NOT NULL DEFAULT 0 CHECK (berat_gram >= 0),
    qty_pcs         INTEGER NOT NULL DEFAULT 0 CHECK (qty_pcs >= 0),
    input_mode      VARCHAR(20) NOT NULL DEFAULT 'berat',
    nominal_asli    INTEGER DEFAULT NULL,
    subtotal        INTEGER NOT NULL CHECK (subtotal >= 0)
);

-- Index untuk performa query dashboard harian, bulanan, & filter pedagang/sayuran/void
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (id_user, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_metode ON transactions (metode_bayar);
CREATE INDEX IF NOT EXISTS idx_transactions_item_type ON transactions (item_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status_date ON transactions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_items_tx_id ON transaction_items (id_transaksi);
CREATE INDEX IF NOT EXISTS idx_price_history_item ON price_history (id_item, changed_at DESC);

-- ============================================================================
-- SEED DATA AWAL (Aman dijalankan berulang kali)
-- ============================================================================

INSERT INTO users (id_user, nama, role, pin, status) VALUES
    ('ADM-001', 'Admin Super Pasar', 'admin', '123456', 'aktif'),
    ('PDG-001', 'Musa', 'pedagang', '1234', 'aktif'),
    ('PDG-002', 'Hucen', 'pedagang', '1234', 'aktif'),
    ('PDG-003', 'Aldi', 'pedagang', '1234', 'aktif'),
    ('SYR-001', 'Toko Sayuran', 'sayuran', '123456', 'aktif')
ON CONFLICT (id_user) DO NOTHING;

INSERT INTO chicken_items (id_item, nama_item, kategori, satuan, harga_per_kg, urutan, updated_by) VALUES
    ('ITM-AYAM', 'Ayam', 'Utuh', 'kg', 34000, 1, 'ADM-001'),
    ('ITM-CEKER', 'Ceker', 'Potongan', 'kg', 26000, 2, 'ADM-001'),
    ('ITM-KERONGKONGAN', 'Kerongkongan', 'Potongan', 'kg', 20000, 3, 'ADM-001'),
    ('ITM-ATI-AMPELA', 'Ati Ampela', 'Jeroan', 'pcs', 2500, 4, 'ADM-001'),
    ('ITM-KEPALA', 'Kepala', 'Potongan', 'kg', 22000, 5, 'ADM-001'),
    ('ITM-PAHA-UTUH', 'Paha Utuh', 'Potongan', 'kg', 38000, 6, 'ADM-001'),
    ('ITM-FILLET', 'Fillet', 'Fillet', 'kg', 48000, 7, 'ADM-001')
ON CONFLICT (id_item) DO NOTHING;
