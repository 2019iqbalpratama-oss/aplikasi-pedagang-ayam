-- ============================================================================
-- MIGRATION V2 — SISTEM DAGANG AYAM (Aman dijalankan di SQL Editor Neon)
-- Menambahkan dukungan:
--   1. Beli Seadanya (gram acak) & Input Nominal Rupiah pada transaction_items
--   2. Satuan 'pcs' untuk produk Ati Ampela (qty_pcs)
--   3. Harga khusus per user (custom_price_per_kg & custom_price_per_pcs)
--   4. Metode pembayaran 'QRIS'
--   5. Role 'sayuran' & akun default SYR-001 (Toko Sayuran)
-- ============================================================================

-- 1. Tambahkan nilai enum baru secara aman (PostgreSQL 12+ / Neon)
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'sayuran';
ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'QRIS';

-- 2. Tambahkan kolom harga khusus pada tabel users
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS custom_price_per_kg INTEGER DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS custom_price_per_pcs INTEGER DEFAULT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_custom_price_kg'
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT chk_users_custom_price_kg
            CHECK (custom_price_per_kg IS NULL OR custom_price_per_kg >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_custom_price_pcs'
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT chk_users_custom_price_pcs
            CHECK (custom_price_per_pcs IS NULL OR custom_price_per_pcs >= 0);
    END IF;
END
$$;

-- 3. Perbarui satuan produk Ati Ampela menjadi 'pcs'
UPDATE chicken_items
SET satuan = 'pcs',
    harga_per_kg = CASE WHEN harga_per_kg = 30000 THEN 2500 ELSE harga_per_kg END,
    updated_at = NOW()
WHERE id_item = 'ITM-ATI-AMPELA';

-- 4. Perbarui tabel transactions agar mendukung item_type ('ayam' | 'sayuran'),
--    total_pcs, dan berat 0/NULL (untuk Toko Sayuran & transaksi pcs saja)
ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS item_type VARCHAR(20) NOT NULL DEFAULT 'ayam',
    ADD COLUMN IF NOT EXISTS total_pcs INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS catatan TEXT DEFAULT '';

ALTER TABLE transactions
    ALTER COLUMN total_berat_kg DROP NOT NULL,
    ALTER COLUMN total_berat_kg SET DEFAULT 0;

ALTER TABLE transactions
    DROP CONSTRAINT IF EXISTS transactions_total_berat_kg_check;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_transactions_total_berat_nonneg'
    ) THEN
        ALTER TABLE transactions
            ADD CONSTRAINT chk_transactions_total_berat_nonneg
            CHECK (total_berat_kg IS NULL OR total_berat_kg >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_transactions_total_pcs_nonneg'
    ) THEN
        ALTER TABLE transactions
            ADD CONSTRAINT chk_transactions_total_pcs_nonneg
            CHECK (total_pcs >= 0);
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_transactions_item_type ON transactions (item_type, created_at DESC);

-- 5. Perbarui tabel transaction_items agar mendukung satuan pcs, berat gram,
--    mode input ('berat' | 'seadanya' | 'nominal' | 'pcs'), & nominal asli
ALTER TABLE transaction_items
    ADD COLUMN IF NOT EXISTS satuan VARCHAR(10) NOT NULL DEFAULT 'kg',
    ADD COLUMN IF NOT EXISTS qty_pcs INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS berat_gram INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS input_mode VARCHAR(20) NOT NULL DEFAULT 'berat',
    ADD COLUMN IF NOT EXISTS nominal_asli INTEGER DEFAULT NULL;

ALTER TABLE transaction_items
    ALTER COLUMN berat_kg DROP NOT NULL,
    ALTER COLUMN berat_kg SET DEFAULT 0;

ALTER TABLE transaction_items
    DROP CONSTRAINT IF EXISTS transaction_items_berat_kg_check;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_tx_items_berat_nonneg'
    ) THEN
        ALTER TABLE transaction_items
            ADD CONSTRAINT chk_tx_items_berat_nonneg
            CHECK (berat_kg IS NULL OR berat_kg >= 0);
    END IF;
END
$$;

-- 6. Seed akun default Toko Sayuran (SYR-001) secara aman
INSERT INTO users (id_user, nama, role, pin, status)
VALUES ('SYR-001', 'Toko Sayuran', 'sayuran', '123456', 'aktif')
ON CONFLICT (id_user) DO NOTHING;
