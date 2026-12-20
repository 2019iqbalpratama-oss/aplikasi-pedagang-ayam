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

    // Izinkan request tanpa Origin (health check, curl, server-to-server)
    if (!origin) {
      return callback(null, { origin: true, credentials: true });
    }

    // Izinkan same-origin otomatis (Frontend & API di domain Vercel yang sama)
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
// Helper Matematika Presisi (Integer Gram Scaling) & Format ID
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

function formatTransactionRows(headerRows, detailRows) {
  const detailsByTx = new Map();
  for (const row of detailRows) {
    const list = detailsByTx.get(row.id_transaksi) || [];
    list.push({
      id_item: row.id_item,
      nama_item: row.nama_item_snap,
      harga_per_kg: Number(row.harga_per_kg),
      berat_kg: Number(row.berat_kg),
      subtotal: Number(row.subtotal),
    });
    detailsByTx.set(row.id_transaksi, list);
  }

  return headerRows.map((tx) => ({
    id_transaksi: tx.id_transaksi,
    id_user: tx.id_user,
    nama_pedagang: tx.nama_pedagang,
    timestamp: tx.created_at instanceof Date ? tx.created_at.toISOString() : tx.created_at,
    metode_bayar: tx.metode_bayar,
    nama_pembeli: tx.nama_pembeli || '',
    status_lunas: Boolean(tx.status_lunas),
    total_berat_kg: Number(tx.total_berat_kg),
    total_bayar: Number(tx.total_bayar),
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
      `SELECT id_user, nama, role, status
       FROM users
       ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id_user ASC`
    );
    res.json(result.rows);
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
      'SELECT id_user, nama, role, pin, status, created_at FROM users WHERE UPPER(id_user) = $1',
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

    res.json({
      user: {
        id_user: user.id_user,
        nama: user.nama,
        role: user.role,
        status: user.status,
        created_at: user.created_at,
      },
    });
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
    res.json(result.rows);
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
    res.json(updatedRes.rows);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('PUT /api/admin/items/prices error:', err);
    res.status(500).json({ message: 'Gagal memperbarui harga pasar harian.' });
  } finally {
    client.release();
  }
});

// ============================================================================
// Transaksi Penjualan (Harian, Simpan Baru, & Pelunasan BON)
// ============================================================================
app.get('/api/transactions/today', async (req, res) => {
  const idUser = req.query.id_user ? String(req.query.id_user).trim().toUpperCase() : null;

  try {
    const params = [];
    let userFilter = '';
    if (idUser) {
      params.push(idUser);
      userFilter = `AND t.id_user = $${params.length}`;
    }

    const headerRes = await pool.query(
      `SELECT t.id_transaksi, t.id_user, u.nama AS nama_pedagang, t.metode_bayar,
              t.nama_pembeli, t.status_lunas, t.total_berat_kg, t.total_bayar, t.created_at
       FROM transactions t
       JOIN users u ON u.id_user = t.id_user
       WHERE (t.created_at AT TIME ZONE 'Asia/Jakarta')::date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
       ${userFilter}
       ORDER BY t.created_at DESC`,
      params
    );

    if (headerRes.rowCount === 0) {
      return res.json([]);
    }

    const txIds = headerRes.rows.map((r) => r.id_transaksi);
    const detailRes = await pool.query(
      `SELECT id_transaksi, id_item, nama_item_snap, harga_per_kg, berat_kg, subtotal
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
  const metodeBayar = String(req.body?.metode_bayar || '').trim();
  const namaPembeli = String(req.body?.nama_pembeli || '').trim();
  const itemsPayload = Array.isArray(req.body?.items) ? req.body.items : [];

  const validMethods = ['TUNAI', 'TRANSFER/QRIS', 'BON/HUTANG'];
  if (!idUser) {
    return res.status(400).json({ message: 'ID User pedagang wajib disertakan.' });
  }
  if (!validMethods.includes(metodeBayar)) {
    return res.status(400).json({ message: 'Metode pembayaran tidak valid.' });
  }
  if (metodeBayar === 'BON/HUTANG' && !namaPembeli) {
    return res.status(400).json({ message: 'Nama pembeli wajib diisi untuk transaksi BON/HUTANG.' });
  }
  if (itemsPayload.length === 0) {
    return res.status(400).json({ message: 'Minimal satu item ayam harus diisi.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userRes = await client.query(
      'SELECT id_user, nama, status FROM users WHERE id_user = $1',
      [idUser]
    );
    if (userRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Akun pedagang tidak ditemukan.' });
    }
    const merchant = userRes.rows[0];
    if (merchant.status !== 'aktif') {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Akun pedagang sedang nonaktif.' });
    }

    const itemIds = itemsPayload.map((i) => i.id_item);
    const masterItemsRes = await client.query(
      'SELECT id_item, nama_item, harga_per_kg FROM chicken_items WHERE id_item = ANY($1::varchar[])',
      [itemIds]
    );
    const masterMap = new Map(masterItemsRes.rows.map((r) => [r.id_item, r]));

    let totalGrams = 0;
    let totalBayar = 0;
    const computedItems = [];

    for (const entry of itemsPayload) {
      const master = masterMap.get(entry.id_item);
      const grams = kgToGrams(entry.berat_kg);
      if (!master || grams <= 0) continue;

      const hargaPerKg = Number(master.harga_per_kg);
      const subtotal = calcSubtotal(grams, hargaPerKg);
      totalGrams += grams;
      totalBayar += subtotal;

      computedItems.push({
        id_item: master.id_item,
        nama_item: master.nama_item,
        harga_per_kg: hargaPerKg,
        berat_kg: gramsToKg(grams),
        subtotal,
      });
    }

    if (computedItems.length === 0 || totalGrams <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Item atau berat transaksi tidak valid.' });
    }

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
    const totalBeratKg = gramsToKg(totalGrams);
    const statusLunas = metodeBayar !== 'BON/HUTANG';

    const insertTxRes = await client.query(
      `INSERT INTO transactions
         (id_transaksi, id_user, metode_bayar, nama_pembeli, status_lunas, total_berat_kg, total_bayar)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING created_at`,
      [
        idTransaksi,
        merchant.id_user,
        metodeBayar,
        metodeBayar === 'BON/HUTANG' ? namaPembeli : '',
        statusLunas,
        totalBeratKg,
        totalBayar,
      ]
    );

    for (const item of computedItems) {
      await client.query(
        `INSERT INTO transaction_items
           (id_transaksi, id_item, nama_item_snap, harga_per_kg, berat_kg, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          idTransaksi,
          item.id_item,
          item.nama_item,
          item.harga_per_kg,
          item.berat_kg,
          item.subtotal,
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      id_transaksi: idTransaksi,
      id_user: merchant.id_user,
      nama_pedagang: merchant.nama,
      timestamp: insertTxRes.rows[0].created_at.toISOString(),
      metode_bayar: metodeBayar,
      nama_pembeli: metodeBayar === 'BON/HUTANG' ? namaPembeli : '',
      status_lunas: statusLunas,
      total_berat_kg: totalBeratKg,
      total_bayar: totalBayar,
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
// Manajemen Akun Pedagang (Admin Super)
// ============================================================================
app.get('/api/admin/users', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id_user, nama, role, pin, status, created_at
       FROM users
       ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id_user ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('GET /api/admin/users error:', err);
    res.status(500).json({ message: 'Gagal memuat daftar user.' });
  }
});

app.post('/api/admin/users', async (req, res) => {
  const nama = String(req.body?.nama || '').trim();
  const pin = String(req.body?.pin || '').replace(/\D/g, '');

  if (nama.length < 2) {
    return res.status(400).json({ message: 'Nama pedagang minimal 2 karakter.' });
  }
  if (pin.length < 4 || pin.length > 6) {
    return res.status(400).json({ message: 'PIN harus terdiri dari 4 sampai 6 angka.' });
  }

  try {
    const existingRes = await pool.query(
      "SELECT id_user FROM users WHERE id_user ~ '^PDG-[0-9]+$'"
    );
    const maxNum = existingRes.rows.reduce((max, row) => {
      const num = parseInt(row.id_user.replace(/^PDG-/i, ''), 10);
      return Number.isFinite(num) && num > max ? num : max;
    }, 0);

    const nextId = `PDG-${String(maxNum + 1).padStart(3, '0')}`;

    const insertRes = await pool.query(
      `INSERT INTO users (id_user, nama, role, pin, status)
       VALUES ($1, $2, 'pedagang', $3, 'aktif')
       RETURNING id_user, nama, role, pin, status, created_at`,
      [nextId, nama, pin]
    );

    res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    console.error('POST /api/admin/users error:', err);
    res.status(500).json({ message: 'Gagal membuat akun pedagang baru.' });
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
       RETURNING id_user, nama, role, pin, status, created_at`,
      [nextStatus, user.id_user]
    );

    res.json(updateRes.rows[0]);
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
