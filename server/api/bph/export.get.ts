import { requireBph } from '~~/server/utils/auth'
import { resolvePeriod } from '~~/server/utils/stats'
import { buildReportCached, type ReportDoc } from '~~/server/utils/report'
import { buildXlsx, buildDocx, type SheetSpec, type DocBlock } from '~~/server/utils/ooxml'

/* ===========================================================================
   ONE-CLICK EXPORT LAPORAN OBSERVASI YAYASAN KSE
   format=xlsx (Excel) | docx (Word) | csv
   Dokumen langsung terisi otomatis: Identitas Laporan, Rekap Kegiatan &
   Kehadiran, Rekap Status Keaktifan, Rekomendasi SP-1, dan Lampiran
   Persentase Keaktifan seluruh beswan aktif.
   =========================================================================== */

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const q = getQuery(event)
  const period = resolvePeriod(q.quarter as string | undefined)
  const format = String(q.format ?? 'xlsx').toLowerCase()

  const report = await buildReportCached(period)
  const slug = `Laporan-Observasi-PSKSE-UNSRAT-${period.quarter}`

  if (format === 'csv') {
    const csv = toCsv(report)
    setHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
    setHeader(event, 'Content-Disposition', `attachment; filename="${slug}.csv"`)
    return `﻿${csv}`
  }

  if (format === 'docx') {
    const buf = buildDocx(docBlocks(report))
    setHeader(event, 'Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    setHeader(event, 'Content-Disposition', `attachment; filename="${slug}.docx"`)
    return buf
  }

  const buf = buildXlsx(sheets(report))
  setHeader(event, 'Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  setHeader(event, 'Content-Disposition', `attachment; filename="${slug}.xlsx"`)
  return buf
})

/* ------------------------------------------------------------------ XLSX */

function sheets(r: ReportDoc): SheetSpec[] {
  const id = r.identity
  const eventHeaders = r.matrixEvents.map(e => e.header)
  const eventWidths = r.matrixEvents.map(() => 22)

  return [
    {
      name: 'Rekap Keaktifan',
      heading: [
        `Rekap Keaktifan Beswan ${id.paguyuban} — ${id.triwulan} (${id.periode})`,
        `Rentang: ${id.rentang} · Total Beswan Aktif: ${id.totalBeswan} · Dicetak: ${id.dicetak}`,
      ],
      header: [
        'No',
        'Nama Lengkap',
        'Persentase (%)',
        'Kategori',
        ...eventHeaders,
        'Total Poin',
        'Hadir',
        'Izin',
        'Alfa',
        'Kuota Izin',
        'No. Registrasi',
        'Kelompok',
        'Status',
      ],
      widths: [
        6, 34, 15, 13,
        ...eventWidths,
        12, 9, 9, 9, 12, 18, 16, 12,
      ],
      rows: r.matrixRows.map(m => [
        m.no,
        m.nama,
        m.persen,
        m.klasifikasi,
        ...m.perEvent,
        m.poin,
        m.hadir,
        m.izin,
        m.alfa,
        m.kuotaIzin,
        m.noReg,
        m.kelompok,
        m.status,
      ]),
    },
    {
      name: 'Ringkasan',
      heading: [
        `${id.judul} — ${id.triwulan} (${id.periode})`,
        `${id.paguyuban} · ${id.universitas}`,
      ],
      header: ['Bagian / Kegiatan', 'Keterangan / Tanggal', 'Hadir / Jumlah', 'Hadir Sebagian', 'Izin', 'Alfa', '% / Rasio'],
      widths: [40, 28, 15, 15, 10, 10, 14],
      rows: [
        ['IDENTITAS LAPORAN', '', '', '', '', '', ''],
        ['Periode Kepengurusan', id.periode, '', '', '', '', ''],
        ['Periode Laporan', id.triwulan, '', '', '', '', ''],
        ['Rentang Tanggal', id.rentang, '', '', '', '', ''],
        ['Jumlah Beswan Aktif', String(id.totalBeswan), id.totalBeswan, '', '', '', ''],
        ['Jumlah Kegiatan Wajib/Selesai', String(id.totalKegiatan), id.totalKegiatan, '', '', '', ''],
        ['Tanggal Cetak', id.dicetak, '', '', '', '', ''],
        ['', '', '', '', '', '', ''],
        ['STATUS KEAKTIFAN BESWAN', 'Kriteria', 'Jumlah', '', '', '', '% dari Total'],
        ...r.classification.map(c => [c.status, c.keterangan, c.jumlah, '', '', '', `${c.persenDariTotal}%`]),
        ['', '', '', '', '', '', ''],
        ['KEHADIRAN PER KEGIATAN (DITUTUP)', 'Tanggal · Kategori', 'Hadir', 'Hadir Sebagian', 'Izin', 'Alfa', '% Hadir'],
        ...(r.events.length
          ? r.events.map(e => [
              e.kegiatan,
              `${e.tanggal} · ${e.kategori}`,
              e.hadir,
              e.hadirSebagian,
              e.izin,
              e.alfa,
              `${e.persen}%`,
            ])
          : [['Belum ada kegiatan ditutup pada periode ini', '-', 0, 0, 0, 0, '0%']]),
      ],
    },
    {
      name: 'Rekomendasi SP',
      heading: ['Tabel Rekomendasi Surat Peringatan (Pasal 12 Ayat 2)'],
      header: ['No', 'No. Registrasi', 'Nama Beswan', 'Jumlah Alfa', 'Rekomendasi', '% Keaktifan', 'Pembinaan'],
      widths: [6, 20, 34, 13, 30, 13, 16],
      rows: r.spRecommendations.length
        ? r.spRecommendations.map(s => [s.no, s.noReg, s.nama, s.alfa, s.tingkat, s.persen, s.dibina])
        : [['-', '-', 'Tidak ada beswan yang menyentuh ambang batas SP', '-', '-', '-', '-']],
    },
    {
      name: 'Catatan Insiden',
      heading: ['Catatan Dugaan Pelanggaran / Insiden'],
      header: ['No', 'Tanggal', 'Nama Beswan', 'Lokasi', 'Kronologi', 'Pembinaan'],
      widths: [6, 16, 28, 22, 60, 16],
      rows: r.incidents.length
        ? r.incidents.map(i => [i.no, i.tanggal, i.nama, i.lokasi, i.kronologi, i.pembinaan])
        : [['-', '-', 'Tidak ada catatan insiden pada periode ini', '-', '-', '-']],
    },
    {
      name: 'Metode',
      heading: ['Metode Perhitungan Keaktifan & Poin — Pedoman Dasar PSKSE UNSRAT'],
      header: ['Aspek', 'Penjelasan Aturan'],
      widths: [28, 84],
      rows: [
        ['Persentase Keaktifan', 'Persentase = (Jumlah HADIR + IZIN disetujui) / Total kegiatan wajib yang menjadi tanggungan beswan × 100%, dibatasi maksimal 100%.'],
        ['Kegiatan Opsional', 'Kategori Yayasan Opsional bersifat sukarela: hadir menambah +15 poin, tidak ikut bernilai 0 dan tidak dihitung sebagai alfa maupun penyebut persentase.'],
        ['Klasifikasi Status', 'HIJAU: kehadiran ≥ 70% · KUNING: kehadiran 40% – 69,9% · MERAH: kehadiran < 40%.'],
        ['Keterlambatan (Pasal 13)', 'Terlambat 0–30 menit: 100% poin penuh · 31–60 menit: 50% poin · > 60 menit: 1 poin mutlak.'],
        ['Ketuntasan Kegiatan', 'Tidak mengikuti kegiatan hingga tuntas dipotong 50% dari nilai kedatangan (kembali 100% bila ada bukti darurat terverifikasi ≤ 1×24 jam).'],
        ['Kuota Izin (Pasal 9)', 'Maksimal 8 kali izin disetujui per periode kepengurusan. Izin resmi bernilai 0 poin namun tidak menggugurkan persentase kehadiran.'],
        ['Radar SP (Pasal 12)', 'Akumulasi 3× Alfa = Rekomendasi SP-1 · 6× Alfa = SP-2 · 9× Alfa = SP-3 (Rekomendasi Pemberhentian).'],
        ['Daftar Kegiatan Periode Ini', r.matrixEvents.length
          ? r.matrixEvents.map((e, i) => `${i + 1}. ${e.header}`).join(' | ')
          : 'Belum ada kegiatan pada periode ini.'],
      ],
    },
  ]
}

/* ------------------------------------------------------------------ DOCX */

function docBlocks(r: ReportDoc): DocBlock[] {
  const id = r.identity
  const blocks: DocBlock[] = [
    { type: 'title', text: id.judul.toUpperCase() },
    { type: 'subtitle', text: `${id.paguyuban} - ${id.universitas}` },

    { type: 'heading', text: '1. Identitas Laporan' },
    {
      type: 'keyvalue',
      items: [
        ['Paguyuban', id.paguyuban],
        ['Perguruan Tinggi', id.universitas],
        ['Periode Kepengurusan', id.periode],
        ['Periode Laporan', id.triwulan],
        ['Rentang Tanggal', id.rentang],
        ['Jumlah Beswan Aktif', String(id.totalBeswan)],
        ['Jumlah Kegiatan Terlaksana', String(id.totalKegiatan)],
        ['Tanggal Cetak', id.dicetak],
        ['Dokumen Acuan', 'Pedoman Dasar PSKSE UNSRAT (15 Agustus 2025)'],
      ],
    },

    { type: 'heading', text: '2. Rekap Kegiatan dan Kehadiran' },
    {
      type: 'table',
      header: ['No', 'Tanggal', 'Nama Kegiatan', 'Kategori', 'Hadir', 'Izin', 'Alfa', '% Hadir'],
      widths: [5, 14, 30, 18, 8, 8, 8, 9],
      rows: r.events.length
        ? r.events.map(e => [e.no, e.tanggal, e.kegiatan, e.kategori, e.hadir, e.izin, e.alfa, `${e.persen}%`])
        : [['-', '-', 'Belum ada kegiatan terlaksana pada periode ini', '-', '-', '-', '-', '-']],
    },

    { type: 'heading', text: '3. Rekap Status Keaktifan' },
    {
      type: 'table',
      header: ['Klasifikasi', 'Keterangan', 'Jumlah Beswan', '% dari Total'],
      widths: [18, 42, 20, 20],
      rows: r.classification.map(c => [c.status, c.keterangan, c.jumlah, `${c.persenDariTotal}%`]),
    },

    { type: 'heading', text: '4. Rekomendasi Surat Peringatan' },
    {
      type: 'paragraph',
      text: 'Berdasarkan Pasal 12 Ayat 2 Pedoman Dasar PSKSE UNSRAT: akumulasi 3 kali alfa menjadi dasar '
        + 'Rekomendasi SP-1, 6 kali alfa SP-2, dan 9 kali alfa SP-3 (rekomendasi pemberhentian kepada Yayasan KSE).',
    },
    {
      type: 'table',
      header: ['No', 'No. Registrasi', 'Nama Beswan', 'Alfa', 'Rekomendasi', '% Keaktifan', 'Pembinaan'],
      widths: [5, 17, 26, 8, 22, 11, 13],
      rows: r.spRecommendations.length
        ? r.spRecommendations.map(s => [s.no, s.noReg, s.nama, s.alfa, s.tingkat, `${s.persen}%`, s.dibina])
        : [['-', '-', 'Tidak ada beswan yang menyentuh ambang batas SP', '-', '-', '-', '-']],
    },

    { type: 'heading', text: '5. Catatan Dugaan Pelanggaran / Insiden' },
    {
      type: 'table',
      header: ['No', 'Tanggal', 'Nama Beswan', 'Lokasi', 'Kronologi', 'Pembinaan'],
      widths: [5, 13, 20, 16, 34, 12],
      rows: r.incidents.length
        ? r.incidents.map(i => [i.no, i.tanggal, i.nama, i.lokasi, i.kronologi, i.pembinaan])
        : [['-', '-', 'Tidak ada catatan insiden pada periode ini', '-', '-', '-']],
    },

    { type: 'heading', text: '6. Lampiran Persentase Keaktifan Seluruh Beswan' },
    {
      type: 'table',
      header: ['No', 'No. Reg', 'Nama Beswan', 'Kelompok', 'Hadir', 'Izin', 'Alfa', 'Poin', '%', 'Klasifikasi'],
      widths: [4, 14, 24, 12, 7, 7, 7, 8, 7, 12],
      rows: r.appendix.map(a => [a.no, a.noReg, a.nama, a.kelompok, a.hadir, a.izin, a.alfa, a.poin, `${a.persen}%`, a.klasifikasi]),
    },
  ]
  return blocks
}

/* ------------------------------------------------------------------- CSV */

function toCsv(r: ReportDoc): string {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines: string[] = []

  lines.push(q(r.identity.judul))
  lines.push([q('Periode Laporan'), q(r.identity.triwulan)].join(','))
  lines.push([q('Rentang'), q(r.identity.rentang)].join(','))
  lines.push([q('Beswan Aktif'), q(r.identity.totalBeswan)].join(','))
  lines.push([q('Kegiatan Terlaksana'), q(r.identity.totalKegiatan)].join(','))
  lines.push('')

  lines.push(q('LAMPIRAN PERSENTASE KEAKTIFAN'))
  lines.push([
    'No', 'Nama Lengkap', 'Persentase (%)', 'Kategori',
    ...r.matrixEvents.map(e => e.header),
    'Total Poin', 'Hadir', 'Izin', 'Alfa', 'Kuota Izin', 'No. Registrasi', 'Kelompok', 'Status',
  ].map(q).join(','))
  for (const m of r.matrixRows) {
    lines.push([
      m.no, m.nama, m.persen, m.klasifikasi,
      ...m.perEvent,
      m.poin, m.hadir, m.izin, m.alfa, m.kuotaIzin, m.noReg, m.kelompok, m.status,
    ].map(q).join(','))
  }

  return lines.join('\r\n')
}
