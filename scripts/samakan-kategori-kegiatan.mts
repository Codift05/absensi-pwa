import postgres from 'postgres'
import { CATEGORY_MATRIX, calcAttendancePoints, type EventCategory } from '../server/utils/points'

/*
 * Sasaran ditentukan lewat TARGET_URL supaya skrip ini dapat dijalankan pada
 * salinan uji maupun produksi tanpa menyunting berkasnya. DRY_RUN=1 menjalankan
 * seluruh perhitungan tanpa satu pun penulisan, sehingga dampaknya dapat
 * dibaca lebih dulu.
 */
const sql = postgres(process.env.TARGET_URL ?? process.env.UJI_URL!)
const KERING = process.env.DRY_RUN === '1'

if (KERING) console.log('*** MODE KERING: tidak ada satu pun perubahan ditulis ***\n')

/** Kategori yang dibetulkan, beserta alasannya. */
const PERBAIKAN: Array<{ tanggal: string; dari: EventCategory; ke: EventCategory; alasan: string }> = [
  { tanggal: '2026-10-03', dari: 'PAGUYUBAN_ON', ke: 'YAYASAN_REG',
    alasan: 'Kegiatan Yayasan KSE (Pasal 13 Ayat 1), tarif 20 - sesuai penilaian di spreadsheet asli' },
  { tanggal: '2026-10-17', dari: 'RAPAT_OFF', ke: 'PAGUYUBAN_OFF',
    alasan: 'Rapat Perdana Paguyuban = kegiatan resmi (salah satu 3 kegiatan wajib di Laporan Triwulan), tarif 15 - sesuai spreadsheet asli' },
]

console.log('=== SEBELUM ===')
for (const r of await sql`
  SELECT e.event_date::text AS tgl, e.category, e.title,
         SUM(a.points_earned)::float AS poin,
         COUNT(*) FILTER (WHERE a.status='HADIR') AS h,
         COUNT(*) FILTER (WHERE a.status='IZIN')  AS i,
         COUNT(*) FILTER (WHERE a.status='ALFA')  AS alf
  FROM events e JOIN attendances a ON a.event_id = e.id
  GROUP BY e.id ORDER BY e.event_date`) {
  console.log(`  ${r.tgl}  ${String(r.category).padEnd(16)} ${String(r.poin).padStart(8)}  ${r.h}H ${r.i}I ${r.alf}A  ${r.title.slice(0, 34)}`)
}

for (const p of PERBAIKAN) {
  const [ev] = await sql`SELECT id, title, category FROM events WHERE event_date = ${p.tanggal}`
  if (!ev) { console.log(`\n!! tidak ada kegiatan ${p.tanggal}`); continue }
  if (ev.category !== p.dari) { console.log(`\n!! ${p.tanggal} kategorinya ${ev.category}, bukan ${p.dari} - dilewati`); continue }

  const spec = CATEGORY_MATRIX[p.ke]
  const rows = await sql`SELECT id, status, late_minutes, is_incomplete, points_earned FROM attendances WHERE event_id = ${ev.id}`

  let ubah = 0
  for (const r of rows) {
    let poin: number
    if (r.status === 'IZIN') poin = spec.izin
    else if (r.status === 'ALFA') poin = spec.alfa
    else poin = calcAttendancePoints({
      basePoints: spec.base,
      lateMinutes: Number(r.late_minutes ?? 0),
      isIncomplete: !!r.is_incomplete,
    }).points
    if (Number(r.points_earned) !== poin) {
      if (!KERING) await sql`UPDATE attendances SET points_earned = ${poin} WHERE id = ${r.id}`
      ubah++
    }
  }
  if (!KERING) await sql`UPDATE events SET category = ${p.ke} WHERE id = ${ev.id}`
  console.log(`\n${p.tanggal} "${ev.title.slice(0, 40)}"`)
  console.log(`   ${p.dari} -> ${p.ke}   (${ubah} dari ${rows.length} baris presensi dihitung ulang)`)
  console.log(`   alasan: ${p.alasan}`)
}

// HUT ILUNI UI: kategori tetap, tarif opsional turun 15 -> 10
{
  const [ev] = await sql`SELECT id, title, category FROM events WHERE event_date = '2026-11-19'`
  const spec = CATEGORY_MATRIX.YAYASAN_OPSIONAL
  const rows = await sql`SELECT id, status, late_minutes, is_incomplete, points_earned FROM attendances WHERE event_id = ${ev.id}`
  let ubah = 0
  for (const r of rows) {
    const poin = r.status === 'IZIN' ? spec.izin
      : r.status === 'ALFA' ? spec.alfa
      : calcAttendancePoints({ basePoints: spec.base, lateMinutes: Number(r.late_minutes ?? 0), isIncomplete: !!r.is_incomplete }).points
    if (Number(r.points_earned) !== poin) {
      if (!KERING) await sql`UPDATE attendances SET points_earned = ${poin} WHERE id = ${r.id}`
      ubah++
    }
  }
  console.log(`\n2026-11-19 "${ev.title}"`)
  console.log(`   kategori tetap YAYASAN_OPSIONAL, tarif 15 -> 10  (${ubah} dari ${rows.length} baris dihitung ulang)`)
}

/*
 * base_points tersimpan per kegiatan, jadi label di layar ("+15 pt") membeku
 * pada nilai saat kegiatan dibuat dan tidak ikut berubah ketika tarif kategori
 * disesuaikan. Tanpa langkah ini, poin yang diberikan sudah benar tetapi
 * keterangan di layar masih menjanjikan angka lama.
 */
{
  const rows = await sql`SELECT id, category, base_points FROM events`
  let ubah = 0
  for (const r of rows) {
    const benar = CATEGORY_MATRIX[r.category as EventCategory]?.base
    if (benar !== undefined && Number(r.base_points) !== benar) {
      if (!KERING) await sql`UPDATE events SET base_points = ${benar} WHERE id = ${r.id}`
      ubah++
    }
  }
  console.log(`\nbase_points disamakan dengan matriks: ${ubah} kegiatan`)
}

/*
 * Anggota COMDEV dibebaskan dari potongan ketidakhadiran. Perubahan kode hanya
 * berlaku untuk baris ALFA yang dibuat sesudahnya, jadi catatan yang terlanjur
 * ada harus dinolkan di sini. Statusnya tetap ALFA supaya kehadiran faktual
 * tetap terbaca di laporan; yang dihapus hanya sanksinya.
 */
{
  const hasil = KERING
    ? await sql`
        SELECT u.full_name, a.points_earned FROM attendances a JOIN users u ON u.id = a.user_id
        WHERE u.is_comdev AND a.status = 'ALFA' AND a.points_earned <> 0`
    : await sql`
        UPDATE attendances a SET points_earned = 0
        FROM users u
        WHERE u.id = a.user_id AND u.is_comdev AND a.status = 'ALFA' AND a.points_earned <> 0
        RETURNING u.full_name, a.points_earned`
  console.log(`\npotongan ALFA anggota COMDEV dinolkan: ${hasil.length} baris`)
}

console.log('\n=== SESUDAH ===')
for (const r of await sql`
  SELECT e.event_date::text AS tgl, e.category, e.title,
         SUM(a.points_earned)::float AS poin,
         COUNT(*) FILTER (WHERE a.status='HADIR') AS h,
         COUNT(*) FILTER (WHERE a.status='IZIN')  AS i,
         COUNT(*) FILTER (WHERE a.status='ALFA')  AS alf
  FROM events e JOIN attendances a ON a.event_id = e.id
  GROUP BY e.id ORDER BY e.event_date`) {
  console.log(`  ${r.tgl}  ${String(r.category).padEnd(16)} ${String(r.poin).padStart(8)}  ${r.h}H ${r.i}I ${r.alf}A  ${r.title.slice(0, 34)}`)
}

await sql.end()
