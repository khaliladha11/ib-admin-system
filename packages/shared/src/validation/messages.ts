// Pesan validasi untuk pengguna: issue Zod (bahasa Inggris, nama kolom teknis seperti
// "locationId: Invalid UUID") diubah menjadi kalimat Bahasa Indonesia yang bisa dipahami.
// Dipakai di HP (fromZodIssues) dan server (validationHook) agar pesannya sama.

/** Bentuk minimal issue Zod 4 yang dibaca di sini. */
export interface ValidationIssue {
  code?: string;
  path: readonly PropertyKey[];
  message: string;
  format?: string;
  origin?: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
}

/** Nama isian dalam kalimat (huruf kecil; dikapitalkan bila di awal kalimat). */
const FIELD_LABELS: Record<string, string> = {
  // Pilihan (id): kalimatnya "Pilih …".
  locationId: 'desa atau wilayah',
  parentId: 'kelompok atau wilayah induk',
  farmerId: 'peternak',
  animalId: 'ternak',
  damId: 'induk',
  userId: 'akun',
  inseminatorId: 'petugas',
  serviceRequestId: 'permintaan',
  semenStockId: 'stok straw',
  calfAnimalId: 'data anak sapi',
  voidsEventId: 'catatan yang dikoreksi',
  // Isian teks/angka.
  name: 'nama',
  phone: 'nomor HP',
  email: 'email',
  password: 'password',
  address: 'alamat',
  code: 'kode',
  role: 'peran',
  level: 'tingkat wilayah',
  eartag: 'nomor eartag',
  qrCode: 'kode QR',
  sex: 'jenis kelamin',
  breed: 'bangsa',
  birthDate: 'tanggal lahir',
  occurredAt: 'tanggal kejadian',
  notes: 'catatan',
  strawCode: 'kode straw',
  bullId: 'ID pejantan',
  bullName: 'nama pejantan',
  batch: 'batch',
  result: 'hasil',
  fetalAgeMonths: 'umur janin',
  method: 'cara',
  trimester: 'trimester',
  calves: 'data anak',
  condition: 'kondisi',
  treatment: 'pengobatan',
  medicine: 'obat',
  weightKg: 'berat (kg)',
  reason: 'alasan',
  rating: 'nilai',
  topic: 'topik',
  message: 'pesan',
  isikhnasOwnerId: 'ID pemilik iSIKHNAS',
  isikhnasAnimalId: 'ID hewan iSIKHNAS',
};

/** Isian berupa pilihan id: kosong/tidak valid berarti belum dipilih. */
const isIdField = (key: string) => key === 'id' || key.endsWith('Id');

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Kunci isian terakhir (bukan indeks array) dari path issue. */
function fieldKey(path: readonly PropertyKey[]): string | null {
  for (let i = path.length - 1; i >= 0; i -= 1) {
    const part = path[i];
    if (typeof part === 'string') return part;
  }
  return null;
}

export function fieldLabel(key: string | null): string {
  if (key === null) return 'isian';
  return FIELD_LABELS[key] ?? 'isian';
}

/**
 * Pesan bawaan Zod (bahasa Inggris). Pesan lain berasal dari skema kita sendiri (sudah Bahasa
 * Indonesia, mis. "Nomor HP hanya berisi angka") dan dipakai apa adanya.
 */
const ZOD_DEFAULT =
  /^(Invalid|Too (small|big)|Expected|Required|Unrecognized|String must|Number must|Array must)/;

export function friendlyIssue(issue: ValidationIssue): string {
  const key = fieldKey(issue.path);
  if (!ZOD_DEFAULT.test(issue.message)) return issue.message;
  const label = fieldLabel(key);
  const Label = capitalize(label);
  const missing = /received undefined|received null/.test(issue.message);

  if (key !== null && isIdField(key) && key !== 'id') {
    return `Pilih ${label}.`;
  }
  switch (issue.code) {
    case 'invalid_type':
      return missing ? `${Label} wajib diisi.` : `${Label} tidak sesuai.`;
    case 'too_small': {
      const min = Number(issue.minimum ?? 0);
      if (issue.origin === 'string') {
        return min <= 1 ? `${Label} wajib diisi.` : `${Label} minimal ${String(min)} karakter.`;
      }
      if (issue.origin === 'array') {
        return min <= 1 ? `Isi ${label} minimal satu.` : `Isi ${label} minimal ${String(min)}.`;
      }
      return `${Label} minimal ${String(min)}.`;
    }
    case 'too_big': {
      const max = Number(issue.maximum ?? 0);
      if (issue.origin === 'string') return `${Label} maksimal ${String(max)} karakter.`;
      if (issue.origin === 'array') return `Isi ${label} paling banyak ${String(max)}.`;
      return `${Label} maksimal ${String(max)}.`;
    }
    case 'invalid_format':
      if (issue.format === 'email') return 'Format email belum benar, contoh: nama@contoh.id.';
      if (issue.format === 'uuid') return `Pilih ${label}.`;
      return `Format ${label} belum benar.`;
    case 'invalid_value':
      return `Pilih ${label} dari daftar.`;
    case 'unrecognized_keys':
      return 'Ada isian yang tidak dikenal.';
    default:
      return `${Label} tidak sesuai.`;
  }
}

/** Semua issue menjadi daftar kalimat, tanpa kalimat ganda. */
export function friendlyIssues(issues: readonly ValidationIssue[]): string[] {
  return [...new Set(issues.map(friendlyIssue))];
}
