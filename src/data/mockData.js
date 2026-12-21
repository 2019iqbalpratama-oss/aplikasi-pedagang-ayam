// ============================================================================
// Data Awal (Seed), Konstanta Penyimpanan, & Utilitas Perhitungan Presisi (V3)
// ============================================================================

export const STORAGE_KEYS = {
  USERS: 'sda_users_v3',
  ITEMS: 'sda_items_v3',
  TRANSACTIONS: 'sda_transactions_v3',
  ACTIVE_USER_ID: 'sda_active_user_id_v3',
};

export const PAYMENT_METHODS = [
  { id: 'TUNAI', label: 'Tunai' },
  { id: 'QRIS', label: 'QRIS' },
  { id: 'BON/HUTANG', label: 'Bon / Hutang' },
];

// ----------------------------------------------------------------------------
// Helper Matematika Presisi (Anti Floating-Point Bug)
// Seluruh operasi berat dikonversi ke integer gram (1 kg = 1000 gram)
// ----------------------------------------------------------------------------

export function parseDecimalInput(value) {
  if (value === null || value === undefined) return 0;
  const normalized = String(value).trim().replace(',', '.');
  if (normalized === '' || normalized === '.') return 0;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

export function parseRupiahInput(value) {
  if (value === null || value === undefined) return 0;
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return 0;
  const num = parseInt(digits, 10);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function formatNumberID(value) {
  const safe = Math.round(Number(value) || 0);
  return safe.toLocaleString('id-ID');
}

export function formatRupiahInput(value) {
  const num = parseRupiahInput(value);
  return num > 0 ? num.toLocaleString('id-ID') : '';
}

export function kgToGrams(kg) {
  const num = parseDecimalInput(kg);
  return Math.round(num * 1000);
}

export function gramsToKg(grams) {
  const safeGrams = Math.max(0, Math.round(Number(grams) || 0));
  return safeGrams / 1000;
}

export function stepKg(currentKg, deltaKg) {
  const nextGrams = Math.max(0, kgToGrams(currentKg) + kgToGrams(deltaKg));
  return gramsToKg(nextGrams);
}

export function sumKgList(kgValues) {
  const totalGrams = kgValues.reduce((acc, val) => acc + kgToGrams(val), 0);
  return gramsToKg(totalGrams);
}

export function calcSubtotal(kg, hargaPerKg) {
  const grams = kgToGrams(kg);
  const price = Math.max(0, Math.round(Number(hargaPerKg) || 0));
  return Math.round((grams * price) / 1000);
}

export function calcSubtotalFromGrams(grams, hargaPerKg) {
  const safeGrams = Math.max(0, Math.round(Number(grams) || 0));
  const price = Math.max(0, Math.round(Number(hargaPerKg) || 0));
  return Math.round((safeGrams * price) / 1000);
}

export function calcGramsFromNominal(nominal, hargaPerKg) {
  const amount = Math.max(0, Math.round(Number(nominal) || 0));
  const price = Math.max(0, Math.round(Number(hargaPerKg) || 0));
  if (amount <= 0 || price <= 0) return 0;
  return Math.round((amount / price) * 1000);
}

export function getEffectiveItemPrice(item, user) {
  if (!item) return 0;
  if (user) {
    if (
      item.id_item === 'ITM-AYAM' &&
      user.custom_price_per_kg !== null &&
      user.custom_price_per_kg !== undefined
    ) {
      return Number(user.custom_price_per_kg);
    }
    if (
      (item.satuan || 'kg') === 'pcs' &&
      user.custom_price_per_pcs !== null &&
      user.custom_price_per_pcs !== undefined
    ) {
      return Number(user.custom_price_per_pcs);
    }
  }
  return Number(item.harga_per_kg || 0);
}

export function formatRupiah(amount) {
  const safe = Math.round(Number(amount) || 0);
  const absFormatted = Math.abs(safe).toLocaleString('id-ID');
  return safe < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatKg(kg) {
  const grams = kgToGrams(kg);
  if (grams === 0) return '0';
  const value = grams / 1000;
  return Number(value.toFixed(3)).toString();
}

export function formatGram(grams) {
  const safe = Math.max(0, Math.round(Number(grams) || 0));
  return `${safe.toLocaleString('id-ID')} g`;
}

export function formatItemQuantityLabel(item) {
  const unit = item.satuan || 'kg';
  if (unit === 'pcs') {
    return `${item.qty_pcs || 0} pcs`;
  }
  const grams =
    Number(item.berat_gram) > 0 ? Math.round(item.berat_gram) : kgToGrams(item.berat_kg);
  if (item.input_mode === 'seadanya' && grams > 0) {
    return `${formatGram(grams)} (${formatKg(gramsToKg(grams))} kg)`;
  }
  if (item.input_mode === 'nominal' && grams > 0) {
    return `≈ ${formatGram(grams)} / ${formatKg(gramsToKg(grams))} kg`;
  }
  return `${formatKg(item.berat_kg)} kg`;
}

export function generateNextUserId(users, role = 'pedagang') {
  const prefix = role === 'sayuran' ? 'SYR' : 'PDG';
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  const maxNum = users.reduce((max, u) => {
    const match = pattern.exec(u.id_user || '');
    if (!match) return max;
    const parsed = parseInt(match[1], 10);
    return parsed > max ? parsed : max;
  }, 0);
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function generateNextMerchantId(users) {
  return generateNextUserId(users, 'pedagang');
}

export function generateTransactionId(existingTransactions = []) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `TRX-${y}${m}${d}-`;

  const maxSeq = existingTransactions.reduce((max, tx) => {
    if (typeof tx.id_transaksi === 'string' && tx.id_transaksi.startsWith(prefix)) {
      const seq = parseInt(tx.id_transaksi.slice(prefix.length), 10);
      return Number.isFinite(seq) && seq > max ? seq : max;
    }
    return max;
  }, 0);

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function isSameLocalDay(isoString, referenceDate = new Date()) {
  if (!isoString) return false;
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) return false;
  return (
    target.getFullYear() === referenceDate.getFullYear() &&
    target.getMonth() === referenceDate.getMonth() &&
    target.getDate() === referenceDate.getDate()
  );
}

export function formatTanggalHariIni(date = new Date()) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatJam(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function isQrisPayment(metode) {
  return metode === 'QRIS' || metode === 'TRANSFER/QRIS';
}

export function buildWhatsAppReceiptText(tx, merchantName) {
  const tanggal = formatTanggalHariIni(new Date(tx.timestamp));
  const jam = formatJam(tx.timestamp);

  if (tx.item_type === 'sayuran') {
    const lines = [
      `*STRUK PEMBAYARAN QRIS — TOKO SAYURAN*`,
      `Lapak: ${merchantName || tx.nama_pedagang} (${tx.id_user})`,
      `No: ${tx.id_transaksi}`,
      `Waktu: ${tanggal}, ${jam} WIB`,
      `--------------------------------`,
      `*TOTAL BAYAR : ${formatRupiah(tx.total_bayar)}*`,
      `Metode Bayar: QRIS (LUNAS)`,
    ];
    if (tx.catatan) {
      lines.push(`Catatan: ${tx.catatan}`);
    }
    lines.push(`--------------------------------`);
    lines.push(`Terima kasih atas belanja Anda!`);
    return lines.join('\n');
  }

  const lines = [
    `*STRUK PENJUALAN AYAM SEGAR*`,
    `Lapak: ${merchantName || tx.nama_pedagang} (${tx.id_user})`,
    `No: ${tx.id_transaksi}`,
    `Waktu: ${tanggal}, ${jam} WIB`,
    `--------------------------------`,
  ];

  (tx.items || []).forEach((item) => {
    const unit = item.satuan || 'kg';
    if (unit === 'pcs') {
      lines.push(
        `• ${item.nama_item}\n  ${item.qty_pcs} pcs × ${formatRupiah(item.harga_per_kg)}/pcs = ${formatRupiah(item.subtotal)}`
      );
    } else if (item.input_mode === 'nominal') {
      const grams = item.berat_gram || kgToGrams(item.berat_kg);
      lines.push(
        `• ${item.nama_item} (Nominal)\n  ≈ ${formatGram(grams)} (${formatKg(item.berat_kg)} kg) @ ${formatRupiah(item.harga_per_kg)}/kg = ${formatRupiah(item.subtotal)}`
      );
    } else if (item.input_mode === 'seadanya') {
      const grams = item.berat_gram || kgToGrams(item.berat_kg);
      lines.push(
        `• ${item.nama_item} (Seadanya)\n  ${formatGram(grams)} (${formatKg(item.berat_kg)} kg) × ${formatRupiah(item.harga_per_kg)}/kg = ${formatRupiah(item.subtotal)}`
      );
    } else {
      lines.push(
        `• ${item.nama_item}\n  ${formatKg(item.berat_kg)} kg × ${formatRupiah(item.harga_per_kg)}/kg = ${formatRupiah(item.subtotal)}`
      );
    }
  });

  lines.push(`--------------------------------`);
  if (Number(tx.total_berat_kg) > 0) {
    lines.push(`Total Berat : ${formatKg(tx.total_berat_kg)} kg`);
  }
  if (Number(tx.total_pcs) > 0) {
    lines.push(`Total Pcs   : ${tx.total_pcs} pcs`);
  }
  lines.push(`*TOTAL BAYAR : ${formatRupiah(tx.total_bayar)}*`);
  lines.push(`Metode Bayar: ${tx.metode_bayar}`);

  if (tx.metode_bayar === 'BON/HUTANG') {
    lines.push(`Pembeli (Bon): ${tx.nama_pembeli || '-'}`);
    lines.push(`Status: ${tx.status_lunas ? 'LUNAS' : 'BELUM LUNAS'}`);
  }

  lines.push(`--------------------------------`);
  lines.push(`Terima kasih atas belanja Anda!`);

  return lines.join('\n');
}

// ----------------------------------------------------------------------------
// Data Seed Awal (Users, Daftar Item Ayam, & Transaksi Contoh Hari Ini)
// ----------------------------------------------------------------------------

export const INITIAL_USERS = [
  {
    id_user: 'ADM-001',
    nama: 'Admin Super Pasar',
    role: 'admin',
    pin: '123456',
    status: 'aktif',
    custom_price_per_kg: null,
    custom_price_per_pcs: null,
    created_at: '2026-01-01T05:00:00.000Z',
  },
  {
    id_user: 'PDG-001',
    nama: 'Musa',
    role: 'pedagang',
    pin: '1234',
    status: 'aktif',
    custom_price_per_kg: null,
    custom_price_per_pcs: null,
    created_at: '2026-01-05T05:00:00.000Z',
  },
  {
    id_user: 'PDG-002',
    nama: 'Hucen',
    role: 'pedagang',
    pin: '1234',
    status: 'aktif',
    custom_price_per_kg: null,
    custom_price_per_pcs: null,
    created_at: '2026-01-08T05:00:00.000Z',
  },
  {
    id_user: 'PDG-003',
    nama: 'Aldi',
    role: 'pedagang',
    pin: '1234',
    status: 'aktif',
    custom_price_per_kg: null,
    custom_price_per_pcs: null,
    created_at: '2026-01-12T05:00:00.000Z',
  },
  {
    id_user: 'SYR-001',
    nama: 'Toko Sayuran',
    role: 'sayuran',
    pin: '123456',
    status: 'aktif',
    custom_price_per_kg: null,
    custom_price_per_pcs: null,
    created_at: '2026-01-15T05:00:00.000Z',
  },
];

export const INITIAL_CHICKEN_ITEMS = [
  {
    id_item: 'ITM-AYAM',
    nama_item: 'Ayam',
    kategori: 'Utuh',
    satuan: 'kg',
    harga_per_kg: 34000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-CEKER',
    nama_item: 'Ceker',
    kategori: 'Potongan',
    satuan: 'kg',
    harga_per_kg: 26000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-KERONGKONGAN',
    nama_item: 'Kerongkongan',
    kategori: 'Potongan',
    satuan: 'kg',
    harga_per_kg: 20000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-ATI-AMPELA',
    nama_item: 'Ati Ampela',
    kategori: 'Jeroan',
    satuan: 'pcs',
    harga_per_kg: 2500,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-KEPALA',
    nama_item: 'Kepala',
    kategori: 'Potongan',
    satuan: 'kg',
    harga_per_kg: 22000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-PAHA-UTUH',
    nama_item: 'Paha Utuh',
    kategori: 'Potongan',
    satuan: 'kg',
    harga_per_kg: 38000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-FILLET',
    nama_item: 'Fillet',
    kategori: 'Fillet',
    satuan: 'kg',
    harga_per_kg: 48000,
    updated_at: new Date().toISOString(),
  },
];

function todayAt(hours, minutes) {
  const now = new Date();
  const d = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours,
    minutes,
    0,
    0
  );
  if (d.getTime() > now.getTime()) {
    return new Date(now.getTime() - (12 - Math.min(hours, 11)) * 15 * 60 * 1000).toISOString();
  }
  return d.toISOString();
}

export function createInitialTransactions() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateTag = `${y}${m}${d}`;

  return [
    {
      id_transaksi: `TRX-${dateTag}-001`,
      id_user: 'PDG-001',
      nama_pedagang: 'Musa',
      user_role: 'pedagang',
      item_type: 'ayam',
      timestamp: todayAt(6, 15),
      metode_bayar: 'TUNAI',
      nama_pembeli: '',
      status_lunas: true,
      catatan: '',
      items: [
        {
          id_item: 'ITM-AYAM',
          nama_item: 'Ayam',
          satuan: 'kg',
          harga_per_kg: 34000,
          berat_kg: 2.5,
          berat_gram: 2500,
          qty_pcs: 0,
          input_mode: 'berat',
          nominal_asli: null,
          subtotal: calcSubtotal(2.5, 34000),
        },
        {
          id_item: 'ITM-ATI-AMPELA',
          nama_item: 'Ati Ampela',
          satuan: 'pcs',
          harga_per_kg: 2500,
          berat_kg: 0,
          berat_gram: 0,
          qty_pcs: 4,
          input_mode: 'pcs',
          nominal_asli: null,
          subtotal: 4 * 2500,
        },
      ],
      total_berat_kg: 2.5,
      total_pcs: 4,
      total_bayar: calcSubtotal(2.5, 34000) + 10000,
    },
    {
      id_transaksi: `TRX-${dateTag}-002`,
      id_user: 'PDG-002',
      nama_pedagang: 'Hucen',
      user_role: 'pedagang',
      item_type: 'ayam',
      timestamp: todayAt(7, 30),
      metode_bayar: 'QRIS',
      nama_pembeli: '',
      status_lunas: true,
      catatan: '',
      items: [
        {
          id_item: 'ITM-AYAM',
          nama_item: 'Ayam',
          satuan: 'kg',
          harga_per_kg: 34000,
          berat_kg: 0.588,
          berat_gram: 588,
          qty_pcs: 0,
          input_mode: 'nominal',
          nominal_asli: 20000,
          subtotal: 20000,
        },
      ],
      total_berat_kg: 0.588,
      total_pcs: 0,
      total_bayar: 20000,
    },
    {
      id_transaksi: `TRX-${dateTag}-003`,
      id_user: 'SYR-001',
      nama_pedagang: 'Toko Sayuran',
      user_role: 'sayuran',
      item_type: 'sayuran',
      timestamp: todayAt(8, 10),
      metode_bayar: 'QRIS',
      nama_pembeli: '',
      status_lunas: true,
      catatan: 'Sayur sop + cabai',
      items: [],
      total_berat_kg: 0,
      total_pcs: 0,
      total_bayar: 25000,
    },
  ];
}
