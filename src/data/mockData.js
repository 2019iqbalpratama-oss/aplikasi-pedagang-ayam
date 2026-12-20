// ============================================================================
// Data Awal (Seed), Konstanta Penyimpanan, & Utilitas Perhitungan Presisi
// ============================================================================

export const STORAGE_KEYS = {
  USERS: 'sda_users_v2',
  ITEMS: 'sda_items_v2',
  TRANSACTIONS: 'sda_transactions_v2',
  ACTIVE_USER_ID: 'sda_active_user_id_v2',
};

export const PAYMENT_METHODS = [
  { id: 'TUNAI', label: 'TUNAI', shortLabel: 'Tunai' },
  { id: 'TRANSFER/QRIS', label: 'TRANSFER/QRIS', shortLabel: 'Transfer/QRIS' },
  { id: 'BON/HUTANG', label: 'BON/HUTANG', shortLabel: 'Bon/Hutang' },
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

export function formatRupiah(amount) {
  const safe = Math.round(Number(amount) || 0);
  const absFormatted = Math.abs(safe).toLocaleString('id-ID');
  return safe < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatKg(kg) {
  const grams = kgToGrams(kg);
  if (grams === 0) return '0';
  const value = grams / 1000;
  // Tampilkan hingga 3 desimal tanpa nol berlebih di belakang (misal 0.5, 1.25, 2)
  return Number(value.toFixed(3)).toString();
}

export function generateNextMerchantId(users) {
  const maxNum = users.reduce((max, u) => {
    const match = /^PDG-(\d+)$/i.exec(u.id_user || '');
    if (!match) return max;
    const parsed = parseInt(match[1], 10);
    return parsed > max ? parsed : max;
  }, 0);
  return `PDG-${String(maxNum + 1).padStart(3, '0')}`;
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

export function buildWhatsAppReceiptText(tx, merchantName) {
  const tanggal = formatTanggalHariIni(new Date(tx.timestamp));
  const jam = formatJam(tx.timestamp);
  const lines = [
    `*STRUK PENJUALAN AYAM SEGAR*`,
    `Lapak: ${merchantName || tx.nama_pedagang} (${tx.id_user})`,
    `No: ${tx.id_transaksi}`,
    `Waktu: ${tanggal}, ${jam} WIB`,
    `--------------------------------`,
  ];

  tx.items.forEach((item) => {
    lines.push(
      `• ${item.nama_item}\n  ${formatKg(item.berat_kg)} kg × ${formatRupiah(item.harga_per_kg)} = ${formatRupiah(item.subtotal)}`
    );
  });

  lines.push(`--------------------------------`);
  lines.push(`Total Berat : ${formatKg(tx.total_berat_kg)} kg`);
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
    created_at: '2026-01-01T05:00:00.000Z',
  },
  {
    id_user: 'PDG-001',
    nama: 'Musa',
    role: 'pedagang',
    pin: '1234',
    status: 'aktif',
    created_at: '2026-01-05T05:00:00.000Z',
  },
  {
    id_user: 'PDG-002',
    nama: 'Hucen',
    role: 'pedagang',
    pin: '1234',
    status: 'aktif',
    created_at: '2026-01-08T05:00:00.000Z',
  },
  {
    id_user: 'PDG-003',
    nama: 'Aldi',
    role: 'pedagang',
    pin: '1234',
    status: 'aktif',
    created_at: '2026-01-12T05:00:00.000Z',
  },
];

export const INITIAL_CHICKEN_ITEMS = [
  {
    id_item: 'ITM-AYAM',
    nama_item: 'Ayam',
    kategori: 'Utuh',
    harga_per_kg: 34000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-CEKER',
    nama_item: 'Ceker',
    kategori: 'Potongan',
    harga_per_kg: 26000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-KERONGKONGAN',
    nama_item: 'Kerongkongan',
    kategori: 'Potongan',
    harga_per_kg: 20000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-ATI-AMPELA',
    nama_item: 'Ati Ampela',
    kategori: 'Jeroan',
    harga_per_kg: 30000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-KEPALA',
    nama_item: 'Kepala',
    kategori: 'Potongan',
    harga_per_kg: 22000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-PAHA-UTUH',
    nama_item: 'Paha Utuh',
    kategori: 'Potongan',
    harga_per_kg: 38000,
    updated_at: new Date().toISOString(),
  },
  {
    id_item: 'ITM-FILLET',
    nama_item: 'Fillet',
    kategori: 'Fillet',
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
  // Pastikan timestamp contoh tidak di masa depan jika jam sekarang lebih pagi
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
      timestamp: todayAt(6, 15),
      metode_bayar: 'TUNAI',
      nama_pembeli: '',
      status_lunas: true,
      items: [
        {
          id_item: 'ITM-AYAM',
          nama_item: 'Ayam',
          harga_per_kg: 34000,
          berat_kg: 2.5,
          subtotal: calcSubtotal(2.5, 34000),
        },
        {
          id_item: 'ITM-CEKER',
          nama_item: 'Ceker',
          harga_per_kg: 26000,
          berat_kg: 1,
          subtotal: calcSubtotal(1, 26000),
        },
      ],
      total_berat_kg: 3.5,
      total_bayar: calcSubtotal(2.5, 34000) + calcSubtotal(1, 26000),
    },
    {
      id_transaksi: `TRX-${dateTag}-002`,
      id_user: 'PDG-001',
      nama_pedagang: 'Musa',
      timestamp: todayAt(7, 30),
      metode_bayar: 'TRANSFER/QRIS',
      nama_pembeli: '',
      status_lunas: true,
      items: [
        {
          id_item: 'ITM-FILLET',
          nama_item: 'Fillet',
          harga_per_kg: 48000,
          berat_kg: 1.5,
          subtotal: calcSubtotal(1.5, 48000),
        },
        {
          id_item: 'ITM-KERONGKONGAN',
          nama_item: 'Kerongkongan',
          harga_per_kg: 20000,
          berat_kg: 2,
          subtotal: calcSubtotal(2, 20000),
        },
      ],
      total_berat_kg: 3.5,
      total_bayar: calcSubtotal(1.5, 48000) + calcSubtotal(2, 20000),
    },
    {
      id_transaksi: `TRX-${dateTag}-003`,
      id_user: 'PDG-002',
      nama_pedagang: 'Hucen',
      timestamp: todayAt(6, 50),
      metode_bayar: 'TUNAI',
      nama_pembeli: '',
      status_lunas: true,
      items: [
        {
          id_item: 'ITM-PAHA-UTUH',
          nama_item: 'Paha Utuh',
          harga_per_kg: 38000,
          berat_kg: 3.2,
          subtotal: calcSubtotal(3.2, 38000),
        },
        {
          id_item: 'ITM-ATI-AMPELA',
          nama_item: 'Ati Ampela',
          harga_per_kg: 30000,
          berat_kg: 1.5,
          subtotal: calcSubtotal(1.5, 30000),
        },
      ],
      total_berat_kg: 4.7,
      total_bayar: calcSubtotal(3.2, 38000) + calcSubtotal(1.5, 30000),
    },
    {
      id_transaksi: `TRX-${dateTag}-004`,
      id_user: 'PDG-002',
      nama_pedagang: 'Hucen',
      timestamp: todayAt(8, 45),
      metode_bayar: 'BON/HUTANG',
      nama_pembeli: 'Warung Bu Tini',
      status_lunas: false,
      items: [
        {
          id_item: 'ITM-AYAM',
          nama_item: 'Ayam',
          harga_per_kg: 34000,
          berat_kg: 5,
          subtotal: calcSubtotal(5, 34000),
        },
        {
          id_item: 'ITM-KEPALA',
          nama_item: 'Kepala',
          harga_per_kg: 22000,
          berat_kg: 1.5,
          subtotal: calcSubtotal(1.5, 22000),
        },
      ],
      total_berat_kg: 6.5,
      total_bayar: calcSubtotal(5, 34000) + calcSubtotal(1.5, 22000),
    },
    {
      id_transaksi: `TRX-${dateTag}-005`,
      id_user: 'PDG-003',
      nama_pedagang: 'Aldi',
      timestamp: todayAt(9, 10),
      metode_bayar: 'BON/HUTANG',
      nama_pembeli: 'Mie Ayam Mas Agus',
      status_lunas: false,
      items: [
        {
          id_item: 'ITM-FILLET',
          nama_item: 'Fillet',
          harga_per_kg: 48000,
          berat_kg: 2.5,
          subtotal: calcSubtotal(2.5, 48000),
        },
        {
          id_item: 'ITM-CEKER',
          nama_item: 'Ceker',
          harga_per_kg: 26000,
          berat_kg: 2,
          subtotal: calcSubtotal(2, 26000),
        },
      ],
      total_berat_kg: 4.5,
      total_bayar: calcSubtotal(2.5, 48000) + calcSubtotal(2, 26000),
    },
  ];
}
