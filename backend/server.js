require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================================================
// Koneksi PostgreSQL (Mendukung Neon / Supabase via DATABASE_URL & Lokal)
// ============================================================================
const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 5432,
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'db_pedagang_ayam',
      }
);

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err);
});

// ============================================================================
// Konfigurasi CORS (Same-Origin Vercel, FRONTEND_URL, & http://localhost:5173)
// ============================================================================
const normalizeOrigin = (url) => String(url || '').trim().replace(/\/+$/, '');

const allowedOrigins = new Set(
  [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
    ...(process.env.FRONTEND_URL
      ? process.env.FRONTEND_URL.split(',').map((u) => normalizeOrigin(u))
      : []),
  ].filter(Boolean)
);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const requestHost = req.header('x-forwarded-host') || req.header('host');

    if (!origin) {
      return callback(null, { origin: true, credentials: true });
    }

    let isSameHost = false;
    try {
      isSameHost = Boolean(requestHost && new URL(origin).host === requestHost);
    } catch {
      isSameHost = false;
    }

    if (isSameHost || allowedOrigins.has(normalizeOrigin(origin))) {
      return callback(null, {
        origin: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
      });
    }

    return callback(new Error(`Origin tidak diizinkan oleh CORS: ${origin}`));
  })
);

app.use(express.json());

// ============================================================================
// Helper Matematika Presisi (Integer Gram Scaling), Harga Khusus, & Format ID
// ============================================================================
function kgToGrams(kg) {
  const num = Number(String(kg ?? 0).replace(',', '.'));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 1000);
}

function gramsToKg(grams) {
  return Math.max(0, Math.round(grams)) / 1000;
}

function calcSubtotal(grams, hargaPerKg) {
  const price = Math.max(0, Math.round(Number(hargaPerKg) || 0));
  return Math.round((grams * price) / 1000);
}

function parseNullablePrice(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(String(value).replace(/[^\d]/g, ''));
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

function getEffectiveItemPrice(masterItem, user) {
  if (user) {
    if (
      masterItem.id_item === 'ITM-AYAM' &&
      user.custom_price_per_kg !== null &&
      user.custom_price_per_kg !== undefined
    ) {
      return Number(user.custom_price_per_kg);
    }
    if (
      masterItem.satuan === 'pcs' &&
      user.custom_price_per_pcs !== null &&
      user.custom_price_per_pcs !== undefined
    ) {
      return Number(user.custom_price_per_pcs);
    }
  }
  return Number(masterItem.harga_per_kg);
}

function getJakartaDateTag() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}${month}${day}`;
}

function formatUserRow(row, includePin = false) {
  const base = {
    id_user: row.id_user,
    nama: row.nama,
    role: row.role,
    status: row.status,
    custom_price_per_kg:
      row.custom_price_per_kg !== null && row.custom_price_per_kg !== undefined
        ? Number(row.custom_price_per_kg)
        : null,
    custom_price_per_pcs:
      row.custom_price_per_pcs !== null && row.custom_price_per_pcs !== undefined
        ? Number(row.custom_price_per_pcs)
        : null,
    created_at: row.created_at,
  };
  if (includePin) {
    base.pin = row.pin;
  }
  return base;
}

function formatTransactionRows(headerRows, detailRows) {
  const detailsByTx = new Map();
  for (const row of detailRows) {
    const list = detailsByTx.get(row.id_transaksi) || [];
    const satuan = row.satuan || 'kg';
    const beratKg = Number(row.berat_kg || 0);
    const beratGram = Number(row.berat_gram || Math.round(beratKg * 1000));
    list.push({
      id_item: row.id_item,
      nama_item: row.nama_item_snap,
      satuan,
      harga_per_kg: Number(row.harga_per_kg),
      berat_kg: beratKg,
      berat_gram: beratGram,
      qty_pcs: Number(row.qty_pcs || 0),
      input_mode: row.input_mode || (satuan === 'pcs' ? 'pcs' : 'berat'),
      nominal_asli:
        row.nominal_asli !== null && row.nominal_asli !== undefined
          ? Number(row.nominal_asli)
          : null,
      subtotal: Number(row.subtotal),
    });
    detailsByTx.set(row.id_transaksi, list);
  }

  return headerRows.map((tx) => ({
    id_transaksi: tx.id_transaksi,
    id_user: tx.id_user,
    nama_pedagang: tx.nama_pedagang,
    user_role: tx.user_role || (tx.item_type === 'sayuran' ? 'sayuran' : 'pedagang'),
    item_type: tx.item_type || (tx.user_role === 'sayuran' ? 'sayuran' : 'ayam'),
    timestamp: tx.created_at instanceof Date ? tx.created_at.toISOString() : tx.created_at,
    metode_bayar: tx.metode_bayar,
    nama_pembeli: tx.nama_pembeli || '',
    status_lunas: Boolean(tx.status_lunas),
    total_berat_kg: Number(tx.total_berat_kg || 0),
    total_pcs: Number(tx.total_pcs || 0),
    total_bayar: Number(tx.total_bayar),
    catatan: tx.catatan || '',
    items: detailsByTx.get(tx.id_transaksi) || [],
  }));
}

// ============================================================================
// Health Check Endpoints
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health/db', async (_req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS server_time');
    res.json({
      status: 'ok',
      database: 'connected',
      server_time: result.rows[0].server_time,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Database health check failed:', err);
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: 'Gagal terhubung ke database PostgreSQL.',
    });
  }
});

// ============================================================================
// Autentikasi & Daftar Akun Publik (Quick Picker Login)
// ============================================================================
app.get('/api/users/public', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id_user, nama, role, status, custom_price_per_kg, custom_price_per_pcs, created_at
       FROM users
       ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'pedagang' THEN 1 ELSE 2 END, id_user ASC`
    );
    res.json(result.rows.map((r) => formatUserRow(r, false)));
  } catch (err) {
    console.error('GET /api/users/public error:', err);
    res.status(500).json({ message: 'Gagal memuat daftar akun.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const idUser = String(req.body?.id_user || '').trim().toUpperCase();
  const pin = String(req.body?.pin || '').trim();

  if (!idUser || !pin) {
    return res.status(400).json({ message: 'ID User dan PIN wajib diisi.' });
  }

  try {
    const result = await pool.query(
      `SELECT id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs, created_at
       FROM users
       WHERE UPPER(id_user) = $1`,
      [idUser]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: `ID User "${idUser}" tidak ditemukan.` });
    }

    const user = result.rows[0];
    if (user.status !== 'aktif') {
      return res.status(403).json({
        message: `Akun ${user.id_user} (${user.nama}) sedang NONAKTIF. Hubungi Admin Super.`,
      });
    }

    if (user.pin !== pin) {
      return res.status(401).json({ message: 'PIN salah. Periksa kembali angka PIN Anda.' });
    }

    res.json({ user: formatUserRow(user, false) });
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    res.status(500).json({ message: 'Terjadi kesalahan saat memproses login.' });
  }
});

// ============================================================================
// Master Item Ayam & Manajemen Harga Harian
// ============================================================================
app.get('/api/items', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id_item, nama_item, kategori, satuan, harga_per_kg, urutan, aktif, updated_at
       FROM chicken_items
       WHERE aktif = TRUE
       ORDER BY urutan ASC, id_item ASC`
    );
    res.json(
      result.rows.map((r) => ({
        ...r,
        satuan: r.satuan || 'kg',
        harga_per_kg: Number(r.harga_per_kg),
      }))
    );
  } catch (err) {
    console.error('GET /api/items error:', err);
    res.status(500).json({ message: 'Gagal memuat daftar item ayam.' });
  }
});

app.put('/api/admin/items/prices', async (req, res) => {
  const prices = req.body?.prices;
  const updatedBy = String(req.body?.updated_by || 'ADM-001').trim().toUpperCase();

  if (!prices || typeof prices !== 'object') {
    return res.status(400).json({ message: 'Payload prices tidak valid.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const currentRes = await client.query(
      'SELECT id_item, harga_per_kg FROM chicken_items WHERE aktif = TRUE'
    );

    for (const row of currentRes.rows) {
      const nextPrice = Number(prices[row.id_item]);
      if (Number.isFinite(nextPrice) && nextPrice >= 0) {
        const rounded = Math.round(nextPrice);
        if (rounded !== Number(row.harga_per_kg)) {
          await client.query(
            `UPDATE chicken_items
             SET harga_per_kg = $1, updated_by = $2, updated_at = NOW()
             WHERE id_item = $3`,
            [rounded, updatedBy, row.id_item]
          );

          await client.query(
            `INSERT INTO price_history (id_item, harga_lama, harga_baru, changed_by)
             VALUES ($1, $2, $3, $4)`,
            [row.id_item, row.harga_per_kg, rounded, updatedBy]
          );
        }
      }
    }

    const updatedRes = await client.query(
      `SELECT id_item, nama_item, kategori, satuan, harga_per_kg, urutan, aktif, updated_at
       FROM chicken_items
       WHERE aktif = TRUE
       ORDER BY urutan ASC, id_item ASC`
    );

    await client.query('COMMIT');
    res.json(
      updatedRes.rows.map((r) => ({
        ...r,
        satuan: r.satuan || 'kg',
        harga_per_kg: Number(r.harga_per_kg),
      }))
    );
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('PUT /api/admin/items/prices error:', err);
    res.status(500).json({ message: 'Gagal memperbarui harga pasar harian.' });
  } finally {
    client.release();
  }
});

// ============================================================================
// Transaksi Penjualan (Pedagang Ayam & Toko Sayuran QRIS)
// ============================================================================
app.get('/api/transactions/today', async (req, res) => {
  const idUser = req.query.id_user ? String(req.query.id_user).trim().toUpperCase() : null;
  const itemType = req.query.item_type ? String(req.query.item_type).trim().toLowerCase() : null;

  try {
    const params = [];
    const filters = [];

    if (idUser) {
      params.push(idUser);
      filters.push(`t.id_user = $${params.length}`);
    }
    if (itemType === 'ayam' || itemType === 'sayuran') {
      params.push(itemType);
      filters.push(`t.item_type = $${params.length}`);
    }

    const extraWhere = filters.length > 0 ? `AND ${filters.join(' AND ')}` : '';

    const headerRes = await pool.query(
      `SELECT t.id_transaksi, t.id_user, u.nama AS nama_pedagang, u.role AS user_role,
              t.item_type, t.metode_bayar, t.nama_pembeli, t.status_lunas,
              t.total_berat_kg, t.total_pcs, t.total_bayar, t.catatan, t.created_at
       FROM transactions t
       JOIN users u ON u.id_user = t.id_user
       WHERE (t.created_at AT TIME ZONE 'Asia/Jakarta')::date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
       ${extraWhere}
       ORDER BY t.created_at DESC`,
      params
    );

    if (headerRes.rowCount === 0) {
      return res.json([]);
    }

    const txIds = headerRes.rows.map((r) => r.id_transaksi);
    const detailRes = await pool.query(
      `SELECT id_transaksi, id_item, nama_item_snap, satuan, harga_per_kg,
              berat_kg, berat_gram, qty_pcs, input_mode, nominal_asli, subtotal
       FROM transaction_items
       WHERE id_transaksi = ANY($1::varchar[])
       ORDER BY id_detail ASC`,
      [txIds]
    );

    res.json(formatTransactionRows(headerRes.rows, detailRes.rows));
  } catch (err) {
    console.error('GET /api/transactions/today error:', err);
    res.status(500).json({ message: 'Gagal memuat transaksi hari ini.' });
  }
});

app.post('/api/transactions', async (req, res) => {
  const idUser = String(req.body?.id_user || '').trim().toUpperCase();
  const rawMetode = String(req.body?.metode_bayar || '').trim();
  const namaPembeli = String(req.body?.nama_pembeli || '').trim();
  const catatan = String(req.body?.catatan || '').trim();
  const itemsPayload = Array.isArray(req.body?.items) ? req.body.items : [];
  const requestedItemType = String(req.body?.item_type || '').trim().toLowerCase();

  if (!idUser) {
    return res.status(400).json({ message: 'ID User wajib disertakan.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userRes = await client.query(
      `SELECT id_user, nama, role, status, custom_price_per_kg, custom_price_per_pcs
       FROM users
       WHERE UPPER(id_user) = $1`,
      [idUser]
    );

    if (userRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Akun user tidak ditemukan.' });
    }

    const merchant = userRes.rows[0];
    if (merchant.status !== 'aktif') {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Akun sedang nonaktif.' });
    }

    const isSayuran = merchant.role === 'sayuran' || requestedItemType === 'sayuran';

    // Generate ID transaksi unik per hari (TRX-YYYYMMDD-NNN)
    const dateTag = getJakartaDateTag();
    const prefix = `TRX-${dateTag}-`;
    const seqRes = await client.query(
      `SELECT id_transaksi
       FROM transactions
       WHERE id_transaksi LIKE $1
       ORDER BY id_transaksi DESC
       LIMIT 1`,
      [`${prefix}%`]
    );

    let nextSeq = 1;
    if (seqRes.rowCount > 0) {
      const lastSeq = parseInt(seqRes.rows[0].id_transaksi.slice(prefix.length), 10);
      if (Number.isFinite(lastSeq)) nextSeq = lastSeq + 1;
    }
    const idTransaksi = `${prefix}${String(nextSeq).padStart(3, '0')}`;

    // ========================================================================
    // CABANG 1: Transaksi Toko Sayuran (Khusus QRIS, tanpa berat / produk ayam)
    // ========================================================================
    if (isSayuran) {
      const totalBayar = Math.round(Number(req.body?.total_bayar) || 0);
      if (totalBayar <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Nominal pembayaran QRIS harus lebih dari Rp 0.' });
      }

      const insertTxRes = await client.query(
        `INSERT INTO transactions
           (id_transaksi, id_user, item_type, metode_bayar, nama_pembeli, status_lunas,
            total_berat_kg, total_pcs, total_bayar, catatan)
         VALUES ($1, $2, 'sayuran', 'QRIS', '', TRUE, 0, 0, $3, $4)
         RETURNING created_at`,
        [idTransaksi, merchant.id_user, totalBayar, catatan]
      );

      await client.query('COMMIT');

      return res.status(201).json({
        id_transaksi: idTransaksi,
        id_user: merchant.id_user,
        nama_pedagang: merchant.nama,
        user_role: merchant.role,
        item_type: 'sayuran',
        timestamp: insertTxRes.rows[0].created_at.toISOString(),
        metode_bayar: 'QRIS',
        nama_pembeli: '',
        status_lunas: true,
        total_berat_kg: 0,
        total_pcs: 0,
        total_bayar: totalBayar,
        catatan,
        items: [],
      });
    }

    // ========================================================================
    // CABANG 2: Transaksi Pedagang Ayam (kg cepat / seadanya gram / nominal Rp / pcs)
    // ========================================================================
    const validMethods = ['TUNAI', 'QRIS', 'TRANSFER/QRIS', 'BON/HUTANG'];
    const metodeBayar = validMethods.includes(rawMetode) ? rawMetode : '';

    if (!metodeBayar) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Metode pembayaran tidak valid.' });
    }
    if (metodeBayar === 'BON/HUTANG' && !namaPembeli) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'Nama pembeli wajib diisi untuk transaksi BON/HUTANG.',
      });
    }
    if (itemsPayload.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Minimal satu item ayam harus diisi.' });
    }

    const itemIds = itemsPayload.map((i) => i.id_item);
    const masterItemsRes = await client.query(
      'SELECT id_item, nama_item, satuan, harga_per_kg FROM chicken_items WHERE id_item = ANY($1::varchar[])',
      [itemIds]
    );
    const masterMap = new Map(masterItemsRes.rows.map((r) => [r.id_item, r]));

    let totalGrams = 0;
    let totalPcs = 0;
    let totalBayar = 0;
    const computedItems = [];

    for (const entry of itemsPayload) {
      const master = masterMap.get(entry.id_item);
      if (!master) continue;

      const satuan = master.satuan || 'kg';
      const effectivePrice = getEffectiveItemPrice(master, merchant);

      if (satuan === 'pcs') {
        const qtyPcs = Math.max(0, Math.round(Number(entry.qty_pcs) || 0));
        if (qtyPcs <= 0) continue;

        const subtotal = qtyPcs * effectivePrice;
        totalPcs += qtyPcs;
        totalBayar += subtotal;

        computedItems.push({
          id_item: master.id_item,
          nama_item: master.nama_item,
          satuan: 'pcs',
          harga_per_kg: effectivePrice,
          berat_kg: 0,
          berat_gram: 0,
          qty_pcs: qtyPcs,
          input_mode: 'pcs',
          nominal_asli: null,
          subtotal,
        });
      } else {
        const mode = String(entry.input_mode || 'berat').toLowerCase();
        const nominalAsli = Math.round(Number(entry.nominal_asli) || 0);

        if (mode === 'nominal' && nominalAsli > 0) {
          const grams =
            effectivePrice > 0 ? Math.round((nominalAsli / effectivePrice) * 1000) : 0;
          const beratKg = gramsToKg(grams);

          totalGrams += grams;
          totalBayar += nominalAsli;

          computedItems.push({
            id_item: master.id_item,
            nama_item: master.nama_item,
            satuan: 'kg',
            harga_per_kg: effectivePrice,
            berat_kg: beratKg,
            berat_gram: grams,
            qty_pcs: 0,
            input_mode: 'nominal',
            nominal_asli: nominalAsli,
            subtotal: nominalAsli,
          });
        } else {
          const explicitGrams = Math.round(Number(entry.berat_gram) || 0);
          const grams = explicitGrams > 0 ? explicitGrams : kgToGrams(entry.berat_kg);
          if (grams <= 0) continue;

          const beratKg = gramsToKg(grams);
          const subtotal = calcSubtotal(grams, effectivePrice);

          totalGrams += grams;
          totalBayar += subtotal;

          computedItems.push({
            id_item: master.id_item,
            nama_item: master.nama_item,
            satuan: 'kg',
            harga_per_kg: effectivePrice,
            berat_kg: beratKg,
            berat_gram: grams,
            qty_pcs: 0,
            input_mode: mode === 'seadanya' ? 'seadanya' : 'berat',
            nominal_asli: null,
            subtotal,
          });
        }
      }
    }

    if (computedItems.length === 0 || (totalGrams <= 0 && totalPcs <= 0)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Item, berat, atau jumlah pcs tidak valid.' });
    }

    // Jika QRIS memiliki penyesuaian/pembulatan nominal dari modal QRIS
    const adjustedTotal = Math.round(Number(req.body?.final_total_bayar) || 0);
    if (metodeBayar === 'QRIS' && adjustedTotal > 0) {
      totalBayar = adjustedTotal;
    }

    const totalBeratKg = gramsToKg(totalGrams);
    const statusLunas = metodeBayar !== 'BON/HUTANG';

    const insertTxRes = await client.query(
      `INSERT INTO transactions
         (id_transaksi, id_user, item_type, metode_bayar, nama_pembeli, status_lunas,
          total_berat_kg, total_pcs, total_bayar, catatan)
       VALUES ($1, $2, 'ayam', $3, $4, $5, $6, $7, $8, $9)
       RETURNING created_at`,
      [
        idTransaksi,
        merchant.id_user,
        metodeBayar,
        metodeBayar === 'BON/HUTANG' ? namaPembeli : '',
        statusLunas,
        totalBeratKg,
        totalPcs,
        totalBayar,
        catatan,
      ]
    );

    for (const item of computedItems) {
      await client.query(
        `INSERT INTO transaction_items
           (id_transaksi, id_item, nama_item_snap, satuan, harga_per_kg,
            berat_kg, berat_gram, qty_pcs, input_mode, nominal_asli, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          idTransaksi,
          item.id_item,
          item.nama_item,
          item.satuan,
          item.harga_per_kg,
          item.berat_kg,
          item.berat_gram,
          item.qty_pcs,
          item.input_mode,
          item.nominal_asli,
          item.subtotal,
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      id_transaksi: idTransaksi,
      id_user: merchant.id_user,
      nama_pedagang: merchant.nama,
      user_role: merchant.role,
      item_type: 'ayam',
      timestamp: insertTxRes.rows[0].created_at.toISOString(),
      metode_bayar: metodeBayar,
      nama_pembeli: metodeBayar === 'BON/HUTANG' ? namaPembeli : '',
      status_lunas: statusLunas,
      total_berat_kg: totalBeratKg,
      total_pcs: totalPcs,
      total_bayar: totalBayar,
      catatan,
      items: computedItems,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/transactions error:', err);
    res.status(500).json({ message: 'Gagal menyimpan transaksi.' });
  } finally {
    client.release();
  }
});

app.patch('/api/transactions/:id/settle', async (req, res) => {
  const idTransaksi = String(req.params.id || '').trim();
  try {
    const result = await pool.query(
      `UPDATE transactions
       SET status_lunas = TRUE
       WHERE id_transaksi = $1
       RETURNING id_transaksi, status_lunas`,
      [idTransaksi]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH /api/transactions/:id/settle error:', err);
    res.status(500).json({ message: 'Gagal melunasi transaksi BON.' });
  }
});

// ============================================================================
// Manajemen Akun User (Admin Super — Pedagang Ayam & Toko Sayuran + Harga Khusus)
// ============================================================================
app.get('/api/admin/users', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs, created_at
       FROM users
       ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'pedagang' THEN 1 ELSE 2 END, id_user ASC`
    );
    res.json(result.rows.map((r) => formatUserRow(r, true)));
  } catch (err) {
    console.error('GET /api/admin/users error:', err);
    res.status(500).json({ message: 'Gagal memuat daftar user.' });
  }
});

app.post('/api/admin/users', async (req, res) => {
  const nama = String(req.body?.nama || '').trim();
  const pin = String(req.body?.pin || '').replace(/\D/g, '');
  const role = req.body?.role === 'sayuran' ? 'sayuran' : 'pedagang';
  const customPriceKg =
    role === 'pedagang' ? parseNullablePrice(req.body?.custom_price_per_kg) : null;
  const customPricePcs =
    role === 'pedagang' ? parseNullablePrice(req.body?.custom_price_per_pcs) : null;

  if (nama.length < 2) {
    return res.status(400).json({ message: 'Nama user minimal 2 karakter.' });
  }
  if (pin.length < 4 || pin.length > 6) {
    return res.status(400).json({ message: 'PIN harus terdiri dari 4 sampai 6 angka.' });
  }

  try {
    const prefix = role === 'sayuran' ? 'SYR' : 'PDG';
    const regex = `^${prefix}-[0-9]+$`;
    const existingRes = await pool.query('SELECT id_user FROM users WHERE id_user ~ $1', [regex]);

    const maxNum = existingRes.rows.reduce((max, row) => {
      const num = parseInt(row.id_user.replace(new RegExp(`^${prefix}-`, 'i'), ''), 10);
      return Number.isFinite(num) && num > max ? num : max;
    }, 0);

    const nextId = `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;

    const insertRes = await pool.query(
      `INSERT INTO users (id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs)
       VALUES ($1, $2, $3, $4, 'aktif', $5, $6)
       RETURNING id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs, created_at`,
      [nextId, nama, role, pin, customPriceKg, customPricePcs]
    );

    res.status(201).json(formatUserRow(insertRes.rows[0], true));
  } catch (err) {
    console.error('POST /api/admin/users error:', err);
    res.status(500).json({ message: 'Gagal membuat akun baru.' });
  }
});

app.patch('/api/admin/users/:id', async (req, res) => {
  const idUser = String(req.params.id || '').trim().toUpperCase();

  try {
    const currentRes = await pool.query(
      'SELECT id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs FROM users WHERE UPPER(id_user) = $1',
      [idUser]
    );

    if (currentRes.rowCount === 0) {
      return res.status(404).json({ message: 'Akun user tidak ditemukan.' });
    }

    const current = currentRes.rows[0];
    const nextNama =
      req.body?.nama !== undefined ? String(req.body.nama).trim() : current.nama;
    const nextPin =
      req.body?.pin !== undefined
        ? String(req.body.pin).replace(/\D/g, '')
        : current.pin;

    if (nextNama.length < 2) {
      return res.status(400).json({ message: 'Nama user minimal 2 karakter.' });
    }
    if (nextPin.length < 4 || nextPin.length > 6) {
      return res.status(400).json({ message: 'PIN harus terdiri dari 4 sampai 6 angka.' });
    }

    const nextCustomKg =
      req.body?.custom_price_per_kg !== undefined
        ? parseNullablePrice(req.body.custom_price_per_kg)
        : current.custom_price_per_kg;
    const nextCustomPcs =
      req.body?.custom_price_per_pcs !== undefined
        ? parseNullablePrice(req.body.custom_price_per_pcs)
        : current.custom_price_per_pcs;

    const updateRes = await pool.query(
      `UPDATE users
       SET nama = $1,
           pin = $2,
           custom_price_per_kg = $3,
           custom_price_per_pcs = $4,
           updated_at = NOW()
       WHERE id_user = $5
       RETURNING id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs, created_at`,
      [
        nextNama,
        nextPin,
        current.role === 'pedagang' ? nextCustomKg : null,
        current.role === 'pedagang' ? nextCustomPcs : null,
        current.id_user,
      ]
    );

    res.json(formatUserRow(updateRes.rows[0], true));
  } catch (err) {
    console.error('PATCH /api/admin/users/:id error:', err);
    res.status(500).json({ message: 'Gagal memperbarui data akun.' });
  }
});

app.patch('/api/admin/users/:id/status', async (req, res) => {
  const idUser = String(req.params.id || '').trim().toUpperCase();

  try {
    const currentRes = await pool.query(
      'SELECT id_user, role, status FROM users WHERE UPPER(id_user) = $1',
      [idUser]
    );

    if (currentRes.rowCount === 0) {
      return res.status(404).json({ message: 'Akun user tidak ditemukan.' });
    }

    const user = currentRes.rows[0];
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Akun Admin Super tidak dapat dinonaktifkan.' });
    }

    const nextStatus = user.status === 'aktif' ? 'nonaktif' : 'aktif';
    const updateRes = await pool.query(
      `UPDATE users
       SET status = $1, updated_at = NOW()
       WHERE id_user = $2
       RETURNING id_user, nama, role, pin, status, custom_price_per_kg, custom_price_per_pcs, created_at`,
      [nextStatus, user.id_user]
    );

    res.json(formatUserRow(updateRes.rows[0], true));
  } catch (err) {
    console.error('PATCH /api/admin/users/:id/status error:', err);
    res.status(500).json({ message: 'Gagal mengubah status akun.' });
  }
});

// Error handler global (termasuk error CORS)
app.use((err, _req, res, _next) => {
  console.error('Server error:', err.message);
  res.status(500).json({ message: err.message || 'Internal Server Error' });
});

// Jalankan server standalone hanya saat dieksekusi langsung (bukan Vercel Serverless)
if (require.main === module && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server Sistem Dagang Ayam berjalan di port ${PORT}`);
  });
}

module.exports = app;
