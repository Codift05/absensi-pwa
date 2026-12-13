/* ===========================================================================
   MESIN KALKULATOR POIN - Pedoman Dasar PSKSE UNSRAT 2025–2026
   Pasal 13 (bobot & keterlambatan), Pasal 9 (kuota izin), Pasal 12 (SP).
   =========================================================================== */

export type EventCategory =
  | 'YAYASAN_CAMP' | 'YAYASAN_REG' | 'YAYASAN_OPSIONAL'
  | 'PAGUYUBAN_OFF' | 'PAGUYUBAN_ON'
  | 'RAPAT_OFF' | 'RAPAT_ON'

export interface CategorySpec {
  code: EventCategory
  label: string
  short: string
  /** Poin hadir penuh */
  base: number
  /** Poin alfa (negatif) */
  alfa: number
  /** Poin izin resmi - selalu 0 */
  izin: 0
  /**
   * Apakah alfa di kategori ini ikut menghitung menuju SP (Pasal 12).
   *
   * Pasal 12 Ayat 2 berbunyi "tidak mengikuti kegiatan Karya Salemba Empat",
   * dan rapat kepanitiaan/divisi bukan kegiatan resmi paguyuban maupun
   * Yayasan. Hasil rapat pengurus: alfa di rapat divisi TIDAK membawa beswan
   * menuju SP, tetapi yang hadir tetap memperoleh poin sesuai Pasal 13 Ayat 2b.
   */
  countsForSp: boolean
}

/** 4.1 Matriks Bobot Poin Dasar Kegiatan (Pasal 13 Ayat 1 & 2) */
export const CATEGORY_MATRIX: Record<EventCategory, CategorySpec> = {
  YAYASAN_CAMP: {
    code: 'YAYASAN_CAMP', base: 25, alfa: -15, izin: 0, countsForSp: true,
    label: 'Kegiatan Yayasan KSE & Donatur (Khusus Camp)', short: 'Yayasan Camp',
  },
  YAYASAN_REG: {
    code: 'YAYASAN_REG', base: 20, alfa: -15, izin: 0, countsForSp: true,
    label: 'Kegiatan atau Rapat Yayasan KSE & Donatur', short: 'Yayasan Reguler',
  },
  YAYASAN_OPSIONAL: {
    code: 'YAYASAN_OPSIONAL', base: 10, alfa: 0, izin: 0, countsForSp: false,
    /*
     * Tarif 10 mengikuti angka yang benar-benar dipakai paguyuban pada
     * HUT ILUNI UI 2026 (9 beswan hadir, masing-masing 10 poin). Kategori ini
     * sendiri tidak ada di Pedoman Dasar dan berdiri di atas Pasal 27:
     * hal yang belum ditetapkan diatur dalam rapat pengurus.
     */
    label: 'Kegiatan Opsional Yayasan / Umum (Sukarela)', short: 'Yayasan Opsional',
  },
  PAGUYUBAN_OFF: {
    code: 'PAGUYUBAN_OFF', base: 15, alfa: -10, izin: 0, countsForSp: true,
    label: 'Kegiatan Offline Paguyuban Sabua KSE UNSRAT', short: 'Paguyuban Offline',
  },
  PAGUYUBAN_ON: {
    code: 'PAGUYUBAN_ON', base: 10, alfa: -10, izin: 0, countsForSp: true,
    label: 'Kegiatan Online Paguyuban Sabua KSE UNSRAT', short: 'Paguyuban Online',
  },
  RAPAT_OFF: {
    code: 'RAPAT_OFF', base: 10, alfa: -10, izin: 0, countsForSp: false,
    label: 'Rapat Offline Kepanitiaan Paguyuban', short: 'Rapat Offline',
  },
  RAPAT_ON: {
    code: 'RAPAT_ON', base: 5, alfa: -10, izin: 0, countsForSp: false,
    label: 'Rapat Online Kepanitiaan Paguyuban', short: 'Rapat Online',
  },
}

export const CATEGORY_LIST = Object.values(CATEGORY_MATRIX)

/**
 * Kategori yang alfanya ikut menghitung menuju SP (Pasal 12 Ayat 2).
 * Rapat kepanitiaan/divisi sengaja tidak masuk - lihat `countsForSp`.
 */
export const SP_CATEGORIES: EventCategory[] = CATEGORY_LIST
  .filter(c => c.countsForSp)
  .map(c => c.code)

/* ---------------------------------------------------------------------------
   4.2 Ketentuan Keterlambatan (Pasal 13 Ayat 3)
   --------------------------------------------------------------------------- */

export type LatenessTier = 'TEPAT_WAKTU' | 'TERLAMBAT_50' | 'LEWAT_1_JAM'

export interface LatenessResult {
  tier: LatenessTier
  label: string
  points: number
  lateMinutes: number
}

/**
 * Hitung poin berdasarkan menit keterlambatan terhadap jam mulai kegiatan.
 *
 * - 0 s.d. 30 menit   → 100% poin penuh
 * - 31 s.d. 60 menit  → 50% poin penuh (mendukung desimal, mis. 7,5 / 2,5)
 * - > 60 menit        → 1 (satu) poin mutlak
 */
export function calcLatenessPoints(basePoints: number, lateMinutes: number): LatenessResult {
  const late = Math.max(0, Math.round(lateMinutes))

  if (late <= 30) {
    return { tier: 'TEPAT_WAKTU', label: 'Tepat Waktu', points: round1(basePoints), lateMinutes: late }
  }
  if (late <= 60) {
    return { tier: 'TERLAMBAT_50', label: `Terlambat ${late} menit (50%)`, points: round1(basePoints / 2), lateMinutes: late }
  }
  return { tier: 'LEWAT_1_JAM', label: `Terlambat ${late} menit (> 1 jam)`, points: 1, lateMinutes: late }
}

/* ---------------------------------------------------------------------------
   4.2b Penetapan tingkat poin secara manual oleh BPH (Pasal 13 Ayat 3)
   --------------------------------------------------------------------------- */

/**
 * Tingkat poin kedatangan yang boleh dipilih BPH saat membetulkan presensi.
 *
 * Ayat 3 hanya mengenal tiga besaran, dan daftar ini sengaja dibatasi persis
 * pada ketiganya. BPH tidak dapat mengetikkan angka bebas: bila poin boleh
 * diisi sesuka hati, koreksi berhenti menjadi penerapan Pedoman dan berubah
 * menjadi kebijaksanaan perorangan yang tidak dapat dibantah oleh beswan.
 *
 * `AUTO` berarti biarkan jam kedatangan yang menentukan, seperti perilaku
 * sebelum penetapan manual ada. Itu tetap menjadi bawaan, karena jam yang
 * tercatat adalah bukti, sedangkan penetapan manual adalah penilaian.
 */
export type PointTier = 'AUTO' | 'PENUH' | 'SETENGAH' | 'SATU'

export interface PointTierSpec {
  code: PointTier
  label: string
  /** Rujukan pasal, ditampilkan apa adanya kepada BPH. */
  pasal: string
  hint: string
}

export const POINT_TIERS: PointTierSpec[] = [
  {
    code: 'AUTO',
    label: 'Ikut jam datang',
    pasal: 'Bawaan',
    hint: 'Dihitung dari jam di atas.',
  },
  {
    code: 'PENUH',
    label: 'Poin penuh',
    pasal: 'Ayat 3 huruf a',
    hint: 'Datang dalam 30 menit pertama.',
  },
  {
    code: 'SETENGAH',
    label: 'Setengah poin',
    pasal: 'Ayat 3 huruf b',
    hint: 'Datang pada menit ke-31 sampai 60.',
  },
  {
    code: 'SATU',
    label: 'Satu poin',
    pasal: 'Ayat 3 huruf c',
    hint: 'Datang lewat dari satu jam.',
  },
]

export function isPointTier(v: unknown): v is PointTier {
  return typeof v === 'string' && POINT_TIERS.some(t => t.code === v)
}

/**
 * Poin kedatangan menurut tingkat yang dipilih.
 *
 * Menit keterlambatan tetap dilaporkan apa adanya walau tingkatnya ditetapkan
 * manual, sebab jam kedatangan adalah catatan peristiwa dan tidak boleh ikut
 * berubah hanya karena poinnya disesuaikan.
 */
export function arrivalPointsForTier(opts: {
  tier?: PointTier | null
  basePoints: number
  lateMinutes: number
}): LatenessResult {
  const late = Math.max(0, Math.round(opts.lateMinutes))

  switch (opts.tier) {
    case 'PENUH':
      return { tier: 'TEPAT_WAKTU', label: 'Poin penuh (ditetapkan BPH)', points: round1(opts.basePoints), lateMinutes: late }
    case 'SETENGAH':
      return { tier: 'TERLAMBAT_50', label: 'Setengah poin (ditetapkan BPH)', points: round1(opts.basePoints / 2), lateMinutes: late }
    case 'SATU':
      return { tier: 'LEWAT_1_JAM', label: 'Satu poin (ditetapkan BPH)', points: 1, lateMinutes: late }
    default:
      return calcLatenessPoints(opts.basePoints, late)
  }
}

/**
 * Pasal 13 Ayat 4 - Tidak mengikuti kegiatan hingga tuntas.
 * Poin dipotong menjadi 50% dari nilai berdasarkan jam kedatangan.
 * Jika ada bukti darurat terverifikasi (≤ 1×24 jam), poin kembali 100%.
 */
export function applyCompletionRule(
  pointsByArrival: number,
  isIncomplete: boolean,
  emergencyExempt: boolean,
): number {
  if (!isIncomplete || emergencyExempt) return round1(pointsByArrival)
  return round1(pointsByArrival / 2)
}

/**
 * Potongan ketidakhadiran untuk satu beswan pada satu kegiatan.
 *
 * Pasal 13 Ayat 1 dan Ayat 2e menetapkan potongan bagi yang tidak hadir, namun
 * anggota Community Development dibebaskan: mereka memperoleh poin bila ikut
 * dan tidak dikenakan potongan bila tidak. Aturan itu sebelumnya ditulis ulang
 * di setiap tempat yang mencatat ALFA, dan satu di antaranya terlewat sehingga
 * koreksi presensi manual mengembalikan potongan yang sudah dihapus di tempat
 * lain. Di sini ia punya satu rumah.
 *
 * Jalur yang menulis ALFA secara massal lewat SQL tidak dapat memanggil fungsi
 * ini dan memakai `CASE WHEN u.is_comdev` yang setara.
 */
export function alfaPointsFor(opts: { isComdev: boolean; alfaPenalty: number }): number {
  return opts.isComdev ? 0 : opts.alfaPenalty
}

/** Kalkulasi penuh satu baris presensi HADIR. */
export function calcAttendancePoints(opts: {
  basePoints: number
  lateMinutes: number
  isIncomplete?: boolean
  emergencyExempt?: boolean
  /** Tingkat poin yang ditetapkan BPH; kosong berarti ikut jam kedatangan. */
  tier?: PointTier | null
}): { points: number; lateness: LatenessResult } {
  const lateness = arrivalPointsForTier({
    tier: opts.tier,
    basePoints: opts.basePoints,
    lateMinutes: opts.lateMinutes,
  })
  const points = applyCompletionRule(lateness.points, !!opts.isIncomplete, !!opts.emergencyExempt)
  return { points, lateness }
}

/** Selisih menit antara waktu check-in dan jam mulai kegiatan (WITA). */
export function minutesLate(eventStartIso: string, checkedInAtIso: string): number {
  const start = new Date(eventStartIso).getTime()
  const scan = new Date(checkedInAtIso).getTime()
  return Math.max(0, Math.floor((scan - start) / 60000))
}

/* ---------------------------------------------------------------------------
   4.3 Kuota izin, Radar SP & Klasifikasi Keaktifan
   --------------------------------------------------------------------------- */

export const MAX_LEAVE_QUOTA = 8

export type SpLevel = 0 | 1 | 2 | 3

/** Pasal 12 Ayat 2 - 3× Alfa = SP-1, 6× = SP-2, 9× = SP-3 (rekomendasi cut). */
export function spLevelFromAlfa(alfaCount: number): SpLevel {
  if (alfaCount >= 9) return 3
  if (alfaCount >= 6) return 2
  if (alfaCount >= 3) return 1
  return 0
}

export function spLabel(level: SpLevel): string {
  switch (level) {
    case 1: return 'Rekomendasi SP-1'
    case 2: return 'Rekomendasi SP-2'
    case 3: return 'Rekomendasi SP-3 (Pemberhentian)'
    default: return 'Aman'
  }
}

export type ActivityStatus = 'HIJAU' | 'KUNING' | 'MERAH'

/** Klasifikasi Keaktifan Laporan Yayasan KSE. */
export function classifyActivity(attendancePercent: number): ActivityStatus {
  if (attendancePercent >= 70) return 'HIJAU'
  if (attendancePercent >= 40) return 'KUNING'
  return 'MERAH'
}

export const STATUS_META: Record<ActivityStatus, { label: string; desc: string; hex: string; tint: string }> = {
  HIJAU: { label: 'HIJAU', desc: 'Kehadiran ≥ 70%', hex: '#10B981', tint: '#D1FAE5' },
  KUNING: { label: 'KUNING', desc: 'Kehadiran 40% – 69,9%', hex: '#F59E0B', tint: '#FEF3C7' },
  MERAH: { label: 'MERAH', desc: 'Kehadiran < 40%', hex: '#F97316', tint: '#FFEDD5' },
}

/**
 * Persentase keaktifan = (HADIR + IZIN disetujui) / total kegiatan yang sudah
 * ditutup pada periode berjalan. Izin resmi tidak menggugurkan kehadiran
 * namun bernilai 0 poin.
 */
export function attendancePercentage(hadir: number, izin: number, totalEvents: number): number {
  if (totalEvents <= 0) return 0
  return Math.min(100, round1(((hadir + izin) / totalEvents) * 100))
}

/* ---------------------------------------------------------------------------
   Periode Triwulan Laporan Yayasan KSE
   --------------------------------------------------------------------------- */

export type QuarterKey = 'TW1' | 'TW2' | 'TW3' | 'TW4' | 'ALL'

export interface Quarter {
  key: QuarterKey
  label: string
  short: string
  /** Bulan 1-12 yang tercakup */
  months: number[]
}

export const QUARTERS: Record<QuarterKey, Quarter> = {
  TW1: { key: 'TW1', label: 'Triwulan 1 (Sep s.d. Nov)', short: 'TW 1', months: [9, 10, 11] },
  TW2: { key: 'TW2', label: 'Triwulan 2 (Des s.d. Feb)', short: 'TW 2', months: [12, 1, 2] },
  TW3: { key: 'TW3', label: 'Triwulan 3 (Mar s.d. Mei)', short: 'TW 3', months: [3, 4, 5] },
  TW4: { key: 'TW4', label: 'Triwulan 4 (Jun s.d. Agu)', short: 'TW 4', months: [6, 7, 8] },
  ALL: { key: 'ALL', label: 'Keseluruhan Periode', short: 'Semua', months: [] },
}

export const QUARTER_LIST = Object.values(QUARTERS)

/**
 * Rentang tanggal (inklusif) sebuah triwulan untuk periode kepengurusan
 * yang dimulai September `startYear`.
 */
export function quarterRange(key: QuarterKey, startYear: number): { from: string; to: string } | null {
  switch (key) {
    case 'TW1': return { from: `${startYear}-09-01`, to: `${startYear}-11-30` }
    case 'TW2': return { from: `${startYear}-12-01`, to: `${startYear + 1}-02-${isLeap(startYear + 1) ? 29 : 28}` }
    case 'TW3': return { from: `${startYear + 1}-03-01`, to: `${startYear + 1}-05-31` }
    case 'TW4': return { from: `${startYear + 1}-06-01`, to: `${startYear + 1}-08-31` }
    default: return null
  }
}

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10
}

/** Format poin gaya Indonesia: 7.5 → "7,5" ; 15 → "15" */
export function formatPoints(n: number | string): string {
  const v = typeof n === 'string' ? Number.parseFloat(n) : n
  if (!Number.isFinite(v)) return '0'
  const r = round1(v)
  return Number.isInteger(r) ? String(r) : String(r).replace('.', ',')
}
