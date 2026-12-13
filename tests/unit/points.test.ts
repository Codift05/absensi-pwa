import { describe, expect, it } from 'vitest'
import {
  CATEGORY_MATRIX,
  MAX_LEAVE_QUOTA,
  alfaPointsFor,
  applyCompletionRule,
  attendancePercentage,
  calcAttendancePoints,
  calcLatenessPoints,
  classifyActivity,
  formatPoints,
  minutesLate,
  quarterRange,
  round1,
  spLabel,
  spLevelFromAlfa,
  SP_CATEGORIES,
} from '~~/server/utils/points'

describe('CATEGORY_MATRIX', () => {
  it('memakai bobot persis seperti Pasal 13 Ayat 1 dan 2', () => {
    expect(CATEGORY_MATRIX.YAYASAN_CAMP).toMatchObject({ base: 25, alfa: -15, izin: 0 })
    expect(CATEGORY_MATRIX.YAYASAN_REG).toMatchObject({ base: 20, alfa: -15, izin: 0 })
    expect(CATEGORY_MATRIX.PAGUYUBAN_OFF).toMatchObject({ base: 15, alfa: -10, izin: 0 })
    expect(CATEGORY_MATRIX.PAGUYUBAN_ON).toMatchObject({ base: 10, alfa: -10, izin: 0 })
    expect(CATEGORY_MATRIX.RAPAT_OFF).toMatchObject({ base: 10, alfa: -10, izin: 0 })
    expect(CATEGORY_MATRIX.RAPAT_ON).toMatchObject({ base: 5, alfa: -10, izin: 0 })
  })

  /*
   * Kategori opsional TIDAK ada di Pedoman Dasar. Ia berdiri di atas Pasal 27
   * (hal yang belum ditetapkan diatur dalam rapat pengurus) dan tarifnya
   * mengikuti angka yang benar-benar dipakai pada HUT ILUNI UI 2026.
   */
  it('memakai tarif 10 untuk kategori opsional di luar Pedoman', () => {
    expect(Object.keys(CATEGORY_MATRIX)).toHaveLength(7)
    expect(CATEGORY_MATRIX.YAYASAN_OPSIONAL).toMatchObject({ base: 10, alfa: 0, izin: 0 })
  })

  it('mengecualikan rapat kepanitiaan dari hitungan SP', () => {
    expect(SP_CATEGORIES).toEqual(
      expect.arrayContaining(['YAYASAN_CAMP', 'YAYASAN_REG', 'PAGUYUBAN_OFF', 'PAGUYUBAN_ON']),
    )
    expect(SP_CATEGORIES).not.toContain('RAPAT_OFF')
    expect(SP_CATEGORIES).not.toContain('RAPAT_ON')
    expect(SP_CATEGORIES).not.toContain('YAYASAN_OPSIONAL')
  })

  it('tetap memberi poin kehadiran pada rapat yang dikecualikan dari SP', () => {
    // Pasal 13 Ayat 2b tetap berlaku walau alfanya tidak menggiring ke SP.
    expect(CATEGORY_MATRIX.RAPAT_OFF.countsForSp).toBe(false)
    expect(CATEGORY_MATRIX.RAPAT_OFF.base).toBe(10)
    expect(CATEGORY_MATRIX.RAPAT_ON.countsForSp).toBe(false)
    expect(CATEGORY_MATRIX.RAPAT_ON.base).toBe(5)
  })
})

describe('calcLatenessPoints', () => {
  it('memberi 100% poin untuk keterlambatan 0 s.d. 30 menit', () => {
    expect(calcLatenessPoints(15, 0)).toEqual({
      tier: 'TEPAT_WAKTU',
      label: 'Tepat Waktu',
      points: 15,
      lateMinutes: 0,
    })
    expect(calcLatenessPoints(15, 30)).toEqual({
      tier: 'TEPAT_WAKTU',
      label: 'Tepat Waktu',
      points: 15,
      lateMinutes: 30,
    })
  })

  it('membatasi keterlambatan negatif menjadi 0 menit', () => {
    expect(calcLatenessPoints(10, -12)).toMatchObject({
      tier: 'TEPAT_WAKTU',
      points: 10,
      lateMinutes: 0,
    })
  })

  it('memberi 50% poin (mendukung desimal .5) untuk keterlambatan 31 s.d. 60 menit', () => {
    expect(calcLatenessPoints(15, 31)).toEqual({
      tier: 'TERLAMBAT_50',
      label: 'Terlambat 31 menit (50%)',
      points: 7.5,
      lateMinutes: 31,
    })
    expect(calcLatenessPoints(5, 60)).toEqual({
      tier: 'TERLAMBAT_50',
      label: 'Terlambat 60 menit (50%)',
      points: 2.5,
      lateMinutes: 60,
    })
  })

  it('membebaskan Community Development dari potongan ketidakhadiran', () => {
    /*
     * Aturan ini pernah tercecer: jalur penutupan dan penyuntingan kegiatan
     * sudah membebaskan comdev, tetapi koreksi presensi manual belum, sehingga
     * satu koreksi mengembalikan potongan yang sudah dihapus.
     */
    expect(alfaPointsFor({ isComdev: true, alfaPenalty: -15 })).toBe(0)
    expect(alfaPointsFor({ isComdev: true, alfaPenalty: -10 })).toBe(0)
    expect(alfaPointsFor({ isComdev: false, alfaPenalty: -15 })).toBe(-15)
    expect(alfaPointsFor({ isComdev: false, alfaPenalty: -10 })).toBe(-10)
    /* Kegiatan opsional tidak berpotongan bagi siapa pun. */
    expect(alfaPointsFor({ isComdev: false, alfaPenalty: 0 })).toBe(0)
  })

  it('memberi 1 poin mutlak jika terlambat lebih dari 60 menit', () => {
    expect(calcLatenessPoints(25, 61)).toEqual({
      tier: 'LEWAT_1_JAM',
      label: 'Terlambat 61 menit (> 1 jam)',
      points: 1,
      lateMinutes: 61,
    })
  })
})

describe('applyCompletionRule & calcAttendancePoints', () => {
  it('memotong poin 50% jika tidak tuntas tanpa pengecualian darurat', () => {
    expect(applyCompletionRule(15, true, false)).toBe(7.5)
    expect(applyCompletionRule(7.5, true, false)).toBe(3.8)
  })

  it('mempertahankan 100% poin jika tuntas atau ada bukti darurat terverifikasi', () => {
    expect(applyCompletionRule(15, false, false)).toBe(15)
    expect(applyCompletionRule(15, true, true)).toBe(15)
  })

  it('menggabungkan aturan keterlambatan dan ketuntasan dalam calcAttendancePoints', () => {
    const res = calcAttendancePoints({
      basePoints: 15,
      lateMinutes: 40,
      isIncomplete: true,
      emergencyExempt: false,
    })
    expect(res.lateness.tier).toBe('TERLAMBAT_50')
    expect(res.lateness.points).toBe(7.5)
    expect(res.points).toBe(3.8)
  })
})

describe('minutesLate', () => {
  it('menghitung selisih menit penuh dan mengembalikan 0 jika scan sebelum acara dimulai', () => {
    expect(minutesLate('2026-10-01T09:00:00+08:00', '2026-10-01T08:50:00+08:00')).toBe(0)
    expect(minutesLate('2026-10-01T09:00:00+08:00', '2026-10-01T09:30:59+08:00')).toBe(30)
    expect(minutesLate('2026-10-01T09:00:00+08:00', '2026-10-01T09:31:00+08:00')).toBe(31)
  })
})

describe('Radar SP, Kuota Izin, dan Klasifikasi Keaktifan', () => {
  it('menetapkan kuota izin maksimal 8', () => {
    expect(MAX_LEAVE_QUOTA).toBe(8)
  })

  it('memetakan jumlah alfa ke level SP sesuai Pasal 12 Ayat 2', () => {
    expect(spLevelFromAlfa(0)).toBe(0)
    expect(spLevelFromAlfa(2)).toBe(0)
    expect(spLevelFromAlfa(3)).toBe(1)
    expect(spLevelFromAlfa(5)).toBe(1)
    expect(spLevelFromAlfa(6)).toBe(2)
    expect(spLevelFromAlfa(8)).toBe(2)
    expect(spLevelFromAlfa(9)).toBe(3)
    expect(spLevelFromAlfa(12)).toBe(3)

    expect(spLabel(0)).toBe('Aman')
    expect(spLabel(1)).toBe('Rekomendasi SP-1')
    expect(spLabel(2)).toBe('Rekomendasi SP-2')
    expect(spLabel(3)).toBe('Rekomendasi SP-3 (Pemberhentian)')
  })

  it('mengklasifikasikan keaktifan HIJAU / KUNING / MERAH sesuai ambang 70% dan 40%', () => {
    expect(classifyActivity(100)).toBe('HIJAU')
    expect(classifyActivity(70)).toBe('HIJAU')
    expect(classifyActivity(69.9)).toBe('KUNING')
    expect(classifyActivity(40)).toBe('KUNING')
    expect(classifyActivity(39.9)).toBe('MERAH')
    expect(classifyActivity(0)).toBe('MERAH')
  })

  it('menghitung persentase keaktifan (HADIR + IZIN) / totalEvents dengan aman', () => {
    expect(attendancePercentage(0, 0, 0)).toBe(0)
    expect(attendancePercentage(7, 0, 10)).toBe(70)
    expect(attendancePercentage(5, 2, 10)).toBe(70)
    expect(attendancePercentage(2, 1, 7)).toBe(42.9)
    expect(attendancePercentage(12, 0, 10)).toBe(100)
  })
})

describe('quarterRange & formatting poin', () => {
  it('menghitung rentang triwulan termasuk tahun kabisat pada TW2', () => {
    expect(quarterRange('TW1', 2026)).toEqual({ from: '2026-09-01', to: '2026-11-30' })
    expect(quarterRange('TW2', 2026)).toEqual({ from: '2026-12-01', to: '2027-02-28' })
    expect(quarterRange('TW2', 2027)).toEqual({ from: '2027-12-01', to: '2028-02-29' })
    expect(quarterRange('TW3', 2026)).toEqual({ from: '2027-03-01', to: '2027-05-31' })
    expect(quarterRange('TW4', 2026)).toEqual({ from: '2027-06-01', to: '2027-08-31' })
    expect(quarterRange('ALL', 2026)).toBeNull()
  })

  it('membulatkan dan memformat poin gaya Indonesia', () => {
    expect(round1(7.54)).toBe(7.5)
    expect(round1(7.55)).toBe(7.6)
    expect(formatPoints(15)).toBe('15')
    expect(formatPoints(7.5)).toBe('7,5')
    expect(formatPoints('2.50')).toBe('2,5')
    expect(formatPoints('invalid')).toBe('0')
  })
})
