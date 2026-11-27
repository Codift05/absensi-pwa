/* ===========================================================================
   ARAH PERPINDAHAN LAYAR
   Pindah ke tab di sebelah kanan -> konten baru masuk dari kanan.
   Pindah ke tab di sebelah kiri  -> konten baru masuk dari kiri.
   Masuk ke layar turunan (mis. Scan, Radar SP) diperlakukan sebagai dorongan
   ke depan, kembali darinya sebagai dorongan mundur.
   =========================================================================== */

/** Urutan tab sesuai bilah navigasi bawah, dipakai untuk menentukan arah. */
const TAB_ORDER: Record<string, string[]> = {
  beswan: ['/', '/riwayat', '/izin', '/profil'],
  bph: ['/bph', '/bph/agenda', '/bph/verifikasi', '/bph/laporan'],
}

export type TabDirection = 'tab-left' | 'tab-right' | 'tab-fade'

function indexOf(path: string): number {
  const set = path.startsWith('/bph') ? TAB_ORDER.bph! : TAB_ORDER.beswan!
  return set.indexOf(path)
}

/**
 * Layar yang berdiri di luar bingkai aplikasi: masuk/keluar akun, layar
 * proyektor, dan pratinjau cetak. Geseran mendatar tidak punya arti di sini,
 * jadi perpindahannya cukup memudar.
 */
function isStandalone(path: string): boolean {
  return path === '/login' || path === '/bph/cetak' || path.startsWith('/bph/proyektor')
}

/** Nama transisi untuk satu perpindahan rute. */
export function directionFor(toPath: string, fromPath: string): TabDirection {
  if (toPath === fromPath) return 'tab-fade'
  if (isStandalone(toPath) || isStandalone(fromPath)) return 'tab-fade'

  const to = indexOf(toPath)
  const from = indexOf(fromPath)

  // Keduanya tab: arah mengikuti urutan di bilah navigasi.
  if (to >= 0 && from >= 0) return to > from ? 'tab-left' : 'tab-right'

  // Masuk ke layar turunan dari sebuah tab: dorong maju.
  if (to < 0 && from >= 0) return 'tab-left'

  // Kembali dari layar turunan ke sebuah tab: dorong mundur.
  if (to >= 0 && from < 0) return 'tab-right'

  return 'tab-fade'
}

export function useTabTransition() {
  return useState<TabDirection>('tab:direction', () => 'tab-fade')
}
