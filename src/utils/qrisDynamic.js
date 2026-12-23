// ============================================================================
// QRIS Dinamis Converter (EMVCo / Bank Indonesia QRIS Standard)
// Mengubah QRIS Statis (010211) menjadi QRIS Dinamis (010212) dengan nominal
// otomatis (Tag 54) dan checksum CRC16-CCITT (0xFFFF, polynomial 0x1021).
// ============================================================================

export const DEFAULT_STATIC_QRIS =
  '00020101021126570011ID.DANA.WWW011893600915303736032502090373603250303UMI51440014ID.CO.QRIS.WWW0215ID10266485375240303UMI5204549953033605802ID5918H, KOMENG, Sembako6005Bogor61051692163041356';

/**
 * Menghitung CRC16-CCITT (init 0xFFFF, polynomial 0x1021)
 * dan mengembalikannya sebagai 4 karakter hexadecimal huruf besar.
 */
export function crc16Ccitt(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Mengonversi string QRIS statis menjadi QRIS dinamis dengan nominal tertentu.
 * @param {string} staticQris - String payload QRIS statis asli
 * @param {number} amount - Nominal tagihan dalam Rupiah bulat (misal 38000)
 * @returns {string} String QRIS dinamis lengkap dengan CRC16 baru
 */
export function generateDynamicQris(staticQris, amount) {
  const cleanQris = String(staticQris || '').trim();
  const intAmount = Math.round(Number(amount));

  if (!cleanQris) {
    throw new Error('String QRIS statis kosong.');
  }
  if (!Number.isFinite(intAmount) || intAmount <= 0) {
    throw new Error('Nominal QRIS harus lebih dari 0.');
  }

  // 1. Hapus 4 karakter CRC16 lama di bagian paling akhir (setelah tag 6304)
  const crcTagIndex = cleanQris.lastIndexOf('6304');
  if (crcTagIndex === -1 || cleanQris.length < crcTagIndex + 8) {
    throw new Error('Format QRIS tidak valid (tag CRC 6304 tidak ditemukan).');
  }
  const withoutCrcValue = cleanQris.slice(0, crcTagIndex);

  // 2. Ubah penanda metode inisiasi 010211 (Statis) -> 010212 (Dinamis)
  const dynamicBody = withoutCrcValue.replace('010211', '010212');

  // 3. Sisipkan Tag 54 (Transaction Amount) tepat sebelum 5802ID
  const countryTag = '5802ID';
  const countryIdx = dynamicBody.indexOf(countryTag);
  if (countryIdx === -1) {
    throw new Error('Format QRIS tidak valid (tag 5802ID tidak ditemukan).');
  }

  const amountStr = String(intAmount);
  const amountLen = String(amountStr.length).padStart(2, '0');
  const amountTag = `54${amountLen}${amountStr}`;

  const payloadWithCrcTag = `${dynamicBody.slice(0, countryIdx)}${amountTag}${dynamicBody.slice(
    countryIdx
  )}6304`;

  // 4. Hitung ulang CRC16-CCITT dan gabungkan kembali
  const newCrc = crc16Ccitt(payloadWithCrcTag);
  return `${payloadWithCrcTag}${newCrc}`;
}
