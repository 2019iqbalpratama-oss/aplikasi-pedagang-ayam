-- ============================================================================
-- MIGRATION V3 — KEUANGAN H.KOMENG (Aman dijalankan di SQL Editor Neon)
-- Menambahkan fitur Void / Pembatalan Transaksi dengan Jejak Audit
-- tanpa menghapus data lama (idempotent dengan IF NOT EXISTS)
-- ============================================================================

-- 1. Tambahkan kolom status transaksi & jejak audit void pada tabel transactions
ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS void_reason TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS voided_by VARCHAR(16) DEFAULT NULL REFERENCES users(id_user);

-- 2. Tambahkan constraint nilai status yang valid ('ACTIVE' atau 'VOID')
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_transactions_status'
    ) THEN
        ALTER TABLE transactions
            ADD CONSTRAINT chk_transactions_status
            CHECK (status IN ('ACTIVE', 'VOID'));
    END IF;
END
$$;

-- 3. Index untuk mempercepat query rekap bulanan & filter transaksi aktif/void
CREATE INDEX IF NOT EXISTS idx_transactions_status_date
    ON transactions (status, created_at DESC);
