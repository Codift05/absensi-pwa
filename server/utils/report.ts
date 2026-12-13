import { sql } from 'drizzle-orm'
import { useDb } from '../database'
import { recapBeswan, readRows, type PeriodFilter, type BeswanRecap } from './stats'
import { CATEGORY_MATRIX, QUARTERS, STATUS_META, formatPoints } from './points'
import { formatDateShort, periodStartYear } from './time'

/* ===========================================================================
   LAPORAN OBSERVASI & REKOMENDASI PAGUYUBAN - Unit ANCD Yayasan KSE
   Struktur mengikuti template resmi:
     1. Identitas Laporan
     2. Rekap Kegiatan & Kehadiran
     3. Rekap Status Keaktifan
     4. Rekomendasi SP-1
     5. Lampiran Persentase Keaktifan seluruh beswan
   =========================================================================== */

export interface ReportEventRow {
  no: number
  id: string
  tanggal: string
  kegiatan: string
  kategori: string
  isOptional: boolean
  poin: number
  hadir: number
  hadirSebagian: number
  izin: number
  alfa: number
  persen: number
}

export interface ReportMatrixEvent {
  id: string
  header: string
  title: string
  dateLabel: string
  category: string
  isOptional: boolean
  status: 'OPEN' | 'CLOSED'
}

export interface ReportMatrixRow {
  no: number
  noReg: string
  nama: string
  kelompok: string
  status: string
  persen: number
  klasifikasi: string
  perEvent: string[]
  poin: string
  hadir: number
  izin: number
  alfa: number
  kuotaIzin: string
}

export interface ReportDoc {
  identity: {
    judul: string
    paguyuban: string
    universitas: string
    periode: string
    triwulan: string
    rentang: string
    totalBeswan: number
    totalKegiatan: number
    dicetak: string
  }
  events: ReportEventRow[]
  classification: {
    status: 'HIJAU' | 'KUNING' | 'MERAH'
    keterangan: string
    jumlah: number
    persenDariTotal: number
  }[]
  spRecommendations: {
    no: number
    /* Dipakai layar untuk menautkan baris ke berkas beswannya. */
    userId: string
    noReg: string
    nama: string
    alfa: number
    tingkat: string
    persen: number
    dibina: string
  }[]
  incidents: {
    no: number
    tanggal: string
    nama: string
    lokasi: string
    kronologi: string
    pembinaan: string
  }[]
  appendix: {
    no: number
    /* Dipakai layar untuk menautkan baris ke berkas beswannya. */
    userId: string
    /*
     * Penanda COMDEV. Lampiran ke Yayasan tetap memuat seluruh beswan dalam
     * satu daftar - penanda ini hanya dipakai layar untuk memisahkan papan
     * peringkat, karena mengadu orang yang dibebaskan dari sanksi dengan yang
     * tidak akan menghasilkan urutan yang menyesatkan.
     */
    isComdev: boolean
    noReg: string
    nama: string
    kelompok: string
    status: string
    hadir: number
    izin: number
    alfa: number
    poin: string
    persen: number
    klasifikasi: string
  }[]
  matrixEvents: ReportMatrixEvent[]
  matrixRows: ReportMatrixRow[]
}

export async function buildReport(period: PeriodFilter): Promise<ReportDoc> {
  const db = useDb()
  /* Seluruh sumber laporan berangkat bersamaan alih-alih antre satu per satu. */
  const [recap, eventRowsRaw, matrixEventsRaw, matrixAttRaw, incidentRowsRaw, counseledRaw] = await Promise.all([
    recapBeswan(period),

    db.execute(sql`
    SELECT e.id::text AS id, e.event_date::text AS event_date, e.title, e.category, e.base_points,
           COUNT(*) FILTER (WHERE a.status = 'HADIR')::int AS hadir,
           COUNT(*) FILTER (WHERE a.status = 'HADIR' AND a.is_incomplete = TRUE)::int AS hadir_sebagian,
           COUNT(*) FILTER (WHERE a.status = 'IZIN')::int  AS izin,
           COUNT(*) FILTER (WHERE a.status = 'ALFA')::int  AS alfa
    FROM events e
    LEFT JOIN attendances a ON a.event_id = e.id
    WHERE e.status = 'CLOSED'
      ${period.from ? sql`AND e.event_date >= ${period.from}` : sql``}
      ${period.to ? sql`AND e.event_date <= ${period.to}` : sql``}
    GROUP BY e.id, e.event_date, e.title, e.category, e.base_points
    ORDER BY e.event_date ASC, e.start_time ASC
  `),

    db.execute(sql`
    SELECT e.id::text AS id, e.event_date::text AS event_date, e.title, e.category, e.status::text AS status
    FROM events e
    WHERE e.status <> 'UPCOMING'
      ${period.from ? sql`AND e.event_date >= ${period.from}` : sql``}
      ${period.to ? sql`AND e.event_date <= ${period.to}` : sql``}
    ORDER BY e.event_date ASC, e.start_time ASC
  `),

    db.execute(sql`
    SELECT a.user_id::text AS user_id, a.event_id::text AS event_id,
           a.status::text AS status, a.is_incomplete
    FROM attendances a
    JOIN events e ON e.id = a.event_id
    WHERE e.status <> 'UPCOMING'
      ${period.from ? sql`AND e.event_date >= ${period.from}` : sql``}
      ${period.to ? sql`AND e.event_date <= ${period.to}` : sql``}
  `),

    db.execute(sql`
    SELECT i.incident_date::text AS incident_date, u.full_name, i.location,
           i.chronology, i.is_counseled
    FROM incident_reports i
    JOIN users u ON u.id = i.user_id
    WHERE TRUE
      ${period.from ? sql`AND i.incident_date >= ${period.from}` : sql``}
      ${period.to ? sql`AND i.incident_date <= ${period.to}` : sql``}
    ORDER BY i.incident_date ASC
  `),

    db.execute(sql`SELECT user_id, level, is_counseled FROM sp_counselings`),
  ])

  const totalBeswan = recap.length
  const eventRows = readRows<{
    id: string; event_date: string; title: string; category: keyof typeof CATEGORY_MATRIX
    base_points: number; hadir: number; hadir_sebagian: number; izin: number; alfa: number
  }>(eventRowsRaw)
  const matrixEventRows = readRows<{
    id: string; event_date: string; title: string; category: keyof typeof CATEGORY_MATRIX; status: 'OPEN' | 'CLOSED'
  }>(matrixEventsRaw)
  const matrixAttRows = readRows<{
    user_id: string; event_id: string; status: 'HADIR' | 'IZIN' | 'ALFA'; is_incomplete: boolean
  }>(matrixAttRaw)
  const incidentRows = readRows<{
    incident_date: string; full_name: string; location: string | null
    chronology: string; is_counseled: boolean
  }>(incidentRowsRaw)
  const counseled = readRows<{ user_id: string; level: number; is_counseled: boolean }>(counseledRaw)

  const attMap = new Map<string, { status: 'HADIR' | 'IZIN' | 'ALFA'; isIncomplete: boolean }>()
  for (const a of matrixAttRows) {
    attMap.set(`${a.user_id}:${a.event_id}`, { status: a.status, isIncomplete: Boolean(a.is_incomplete) })
  }

  const matrixEvents: ReportMatrixEvent[] = matrixEventRows.map((e) => {
    const dateLabel = formatDateShort(e.event_date)
    const isOptional = e.category === 'YAYASAN_OPSIONAL'
    const suffix = [
      isOptional ? 'opsional' : '',
      e.status === 'OPEN' ? 'berjalan' : '',
    ].filter(Boolean).join(', ')
    return {
      id: e.id,
      title: e.title,
      dateLabel,
      category: CATEGORY_MATRIX[e.category]?.short ?? String(e.category),
      isOptional,
      status: e.status,
      header: `${e.title} (${dateLabel}${suffix ? ` · ${suffix}` : ''})`,
    }
  })

  const matrixRows: ReportMatrixRow[] = recap.map((r, i) => ({
    no: i + 1,
    noReg: r.noReg,
    nama: r.fullName,
    kelompok: r.studyGroup === 'KOAS_PROFESI' ? 'Koas & Profesi' : 'Reguler',
    status: r.memberStatus === 'MAGANG' ? 'Magang' : 'Pengurus',
    persen: r.attendancePercent,
    klasifikasi: r.status,
    perEvent: matrixEvents.map((ev) => {
      const a = attMap.get(`${r.userId}:${ev.id}`)
      if (a) {
        if (a.status === 'HADIR') return a.isIncomplete ? 'Hadir sebagian' : 'Hadir'
        if (a.status === 'IZIN') return 'Izin'
        return 'Alfa'
      }
      if (ev.isOptional) return 'Tidak ikut'
      if (ev.status === 'OPEN') return 'Belum absen'
      return 'Tanpa data'
    }),
    poin: formatPoints(r.totalPoints),
    hadir: r.hadir,
    izin: r.izin,
    alfa: r.alfa,
    kuotaIzin: `${r.leaveUsed}/${r.leaveQuota}`,
  }))

  const startYear = periodStartYear()
  const quarterLabel = QUARTERS[period.quarter].label

  const classification = (['HIJAU', 'KUNING', 'MERAH'] as const).map((s) => {
    const jumlah = recap.filter(r => r.status === s).length
    return {
      status: s,
      keterangan: STATUS_META[s].desc,
      jumlah,
      persenDariTotal: totalBeswan ? Math.round((jumlah / totalBeswan) * 1000) / 10 : 0,
    }
  })

  return {
    identity: {
      judul: 'Laporan Observasi dan Rekomendasi Paguyuban',
      paguyuban: 'Paguyuban Sabua Karya Salemba Empat',
      universitas: 'Universitas Sam Ratulangi Manado',
      periode: `${startYear}–${startYear + 1}`,
      triwulan: quarterLabel,
      rentang: period.from && period.to
        ? `${formatDateShort(period.from)} s.d. ${formatDateShort(period.to)}`
        : 'Seluruh periode kepengurusan',
      totalBeswan,
      totalKegiatan: eventRows.length,
      dicetak: formatDateShort(new Date()),
    },

    events: eventRows.map((e, i) => ({
      no: i + 1,
      id: e.id,
      tanggal: formatDateShort(e.event_date),
      kegiatan: e.title,
      kategori: CATEGORY_MATRIX[e.category]?.short ?? String(e.category),
      isOptional: e.category === 'YAYASAN_OPSIONAL',
      poin: Number(e.base_points),
      hadir: Number(e.hadir),
      hadirSebagian: Number(e.hadir_sebagian),
      izin: Number(e.izin),
      alfa: Number(e.alfa),
      persen: totalBeswan ? Math.round((Number(e.hadir) / totalBeswan) * 1000) / 10 : 0,
    })),

    classification,

    spRecommendations: recap
      .filter(r => r.spLevel > 0)
      .sort((a, b) => b.spLevel - a.spLevel || b.alfaSp - a.alfaSp)
      .map((r, i) => ({
        no: i + 1,
        userId: r.userId,
        noReg: r.noReg,
        nama: r.fullName,
        /*
         * Angka yang mendasari tingkat SP, bukan cacah alfa pada triwulan yang
         * sedang dilihat. Memakai yang kedua membuat lampiran menulis hal yang
         * saling bertentangan, mis. "2x alfa - Rekomendasi SP-1" padahal
         * ambang SP-1 adalah 3 kali.
         */
        alfa: r.alfaSp,
        tingkat: r.spLabel,
        persen: r.attendancePercent,
        dibina: counseled.find(c => c.user_id === r.userId && c.level === r.spLevel)?.is_counseled
          ? 'Sudah dibina' : 'Belum dibina',
      })),

    incidents: incidentRows.map((r, i) => ({
      no: i + 1,
      tanggal: formatDateShort(r.incident_date),
      nama: r.full_name,
      lokasi: r.location ?? '-',
      kronologi: r.chronology,
      pembinaan: r.is_counseled ? 'Sudah dibina' : 'Belum dibina',
    })),

    appendix: recap.map((r, i) => ({
      no: i + 1,
      userId: r.userId,
      isComdev: r.isComdev,
      noReg: r.noReg,
      nama: r.fullName,
      kelompok: r.studyGroup === 'KOAS_PROFESI' ? 'Koas & Profesi' : 'Reguler',
      status: r.memberStatus === 'MAGANG' ? 'Magang' : 'Pengurus',
      hadir: r.hadir,
      izin: r.izin,
      alfa: r.alfa,
      poin: formatPoints(r.totalPoints),
      persen: r.attendancePercent,
      klasifikasi: r.status,
    })),
    matrixEvents,
    matrixRows,
  }
}

/* ===========================================================================
   CACHE LAPORAN
   Satu kali buka halaman Laporan lalu mengunduh XLSX, DOCX, dan CSV berarti
   laporan yang sama dihitung ulang empat kali. Hasilnya disimpan sebentar
   dan dipakai bersama oleh pratinjau maupun ketiga format ekspor.

   Masa simpan sengaja pendek (60 detik). Laporan triwulan tidak menuntut
   kesegaran per detik, sementara Dashboard BPH yang memuat antrean izin
   sengaja TIDAK di-cache agar persetujuan langsung terlihat.
   =========================================================================== */
export const buildReportCached = defineCachedFunction(buildReport, {
  name: 'laporan-observasi',
  maxAge: 60,
  swr: true,
  getKey: (period: PeriodFilter) => `${period.quarter}:${period.from ?? 'awal'}:${period.to ?? 'akhir'}`,
})
