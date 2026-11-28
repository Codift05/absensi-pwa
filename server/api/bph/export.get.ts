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
  return [
    {
      name: '1. Identitas',
      heading: [id.judul],
      header: ['Keterangan', 'Isi'],
      widths: [34, 56],
      rows: [
        ['Paguyuban', id.paguyuban],
        ['Perguruan Tinggi', id.universitas],
        ['Periode Kepengurusan', id.periode],
        ['Periode Laporan', id.triwulan],
        ['Rentang Tanggal', id.rentang],
        ['Jumlah Beswan Aktif', id.totalBeswan],
        ['Jumlah Kegiatan Terlaksana', id.totalKegiatan],
        ['Tanggal Cetak', id.dicetak],
        ['Dokumen Acuan', 'Pedoman Dasar PSKSE UNSRAT (15 Agustus 2025)'],
      ],
    },
    {
      name: '2. Rekap Kegiatan',
      heading: ['Tabel Rekap Kegiatan & Kehadiran'],
      header: ['No', 'Tanggal', 'Nama Kegiatan', 'Kategori', 'Poin Dasar', 'Hadir', 'Izin', 'Alfa', '% Hadir'],
      widths: [6, 16, 42, 22, 11, 9, 9, 9, 11],
      rows: r.events.map(e => [e.no, e.tanggal, e.kegiatan, e.kategori, e.poin, e.hadir, e.izin, e.alfa, e.persen]),
    },
    {
      name: '3. Status Keaktifan',
      heading: ['Tabel Rekap Status Keaktifan'],
      header: ['Klasifikasi', 'Keterangan', 'Jumlah Beswan', '% dari Total'],
      widths: [16, 34, 16, 16],
      rows: r.classification.map(c => [c.status, c.keterangan, c.jumlah, c.persenDariTotal]),
    },
    {
      name: '4. Rekomendasi SP',
      heading: ['Tabel Rekomendasi Surat Peringatan (Pasal 12 Ayat 2)'],
      header: ['No', 'No. Registrasi', 'Nama Beswan', 'Jumlah Alfa', 'Rekomendasi', '% Keaktifan', 'Pembinaan'],
      widths: [6, 20, 34, 13, 30, 13, 16],
      rows: r.spRecommendations.length
        ? r.spRecommendations.map(s => [s.no, s.noReg, s.nama, s.alfa, s.tingkat, s.persen, s.dibina])
        : [['-', '-', 'Tidak ada beswan yang menyentuh ambang batas SP', '-', '-', '-', '-']],
    },
    {
      name: '5. Lampiran Keaktifan',
      heading: ['Lampiran Persentase Keaktifan Seluruh Beswan'],
      header: ['No', 'No. Registrasi', 'Nama Beswan', 'Kelompok', 'Status', 'Hadir', 'Izin', 'Alfa', 'Total Poin', '% Keaktifan', 'Klasifikasi'],
      widths: [6, 20, 34, 16, 12, 9, 9, 9, 12, 13, 14],
      rows: r.appendix.map(a => [a.no, a.noReg, a.nama, a.kelompok, a.status, a.hadir, a.izin, a.alfa, a.poin, a.persen, a.klasifikasi]),
    },
    {
      name: '6. Catatan Insiden',
      heading: ['Catatan Dugaan Pelanggaran / Insiden'],
      header: ['No', 'Tanggal', 'Nama Beswan', 'Lokasi', 'Kronologi', 'Pembinaan'],
      widths: [6, 16, 28, 22, 60, 16],
      rows: r.incidents.length
        ? r.incidents.map(i => [i.no, i.tanggal, i.nama, i.lokasi, i.kronologi, i.pembinaan])
        : [['-', '-', 'Tidak ada catatan insiden pada periode ini', '-', '-', '-']],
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
  lines.push(['No', 'No. Registrasi', 'Nama Beswan', 'Kelompok', 'Status', 'Hadir', 'Izin', 'Alfa', 'Total Poin', '% Keaktifan', 'Klasifikasi'].map(q).join(','))
  for (const a of r.appendix) {
    lines.push([a.no, a.noReg, a.nama, a.kelompok, a.status, a.hadir, a.izin, a.alfa, a.poin, a.persen, a.klasifikasi].map(q).join(','))
  }

  return lines.join('\r\n')
}
