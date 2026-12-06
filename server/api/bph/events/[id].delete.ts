import { eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { readRows } from '~~/server/utils/stats'
import { formatDateShort } from '~~/server/utils/time'

/* ===========================================================================
   HAPUS AGENDA

   Kunci asing attendances.event_id dan leave_requests.event_id memakai
   ON DELETE CASCADE, jadi satu perintah hapus di sini ikut melenyapkan
   seluruh presensi dan pengajuan izin yang menempel pada agenda tersebut.
   Poin beswan yang sudah terkumpul ikut hilang, dan jumlah alfa yang
   menentukan rekomendasi SP ikut berubah.

   Karena itu penghapusan tidak pernah terjadi dalam satu ketukan. Permintaan
   pertama hanya MENGHITUNG apa yang akan hilang dan menolak dengan 409 beserta
   rinciannya, sehingga layar dapat menyebut angka yang sebenarnya, bukan
   peringatan umum. Baru permintaan kedua dengan `force` yang benar-benar
   menghapus.

   Langkah ganda ini berlaku juga untuk agenda yang masih kosong. Angkanya
   memang nol, tetapi sebuah tombol hapus yang langsung bekerja pada ketukan
   pertama terlalu mudah tersenggol di layar sentuh.
   =========================================================================== */

interface Dampak {
  hadir: number
  izin: number
  alfa: number
  leaves: number
  total: number
}

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const force = String(getQuery(event).force ?? '') === '1'
  const db = useDb()

  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, id)).limit(1)
  if (!ev) throw createError({ statusCode: 404, statusMessage: 'Agenda tidak ditemukan.' })

  const hitung = readRows<{
    hadir: number; izin: number; alfa: number; leaves: number
  }>(await db.execute(sql`
    SELECT
      (SELECT COUNT(*) FILTER (WHERE status = 'HADIR') FROM attendances WHERE event_id = ${id}::uuid)::int AS hadir,
      (SELECT COUNT(*) FILTER (WHERE status = 'IZIN')  FROM attendances WHERE event_id = ${id}::uuid)::int AS izin,
      (SELECT COUNT(*) FILTER (WHERE status = 'ALFA')  FROM attendances WHERE event_id = ${id}::uuid)::int AS alfa,
      (SELECT COUNT(*) FROM leave_requests WHERE event_id = ${id}::uuid)::int                              AS leaves
  `))[0]

  const dampak: Dampak = {
    hadir: Number(hitung?.hadir ?? 0),
    izin: Number(hitung?.izin ?? 0),
    alfa: Number(hitung?.alfa ?? 0),
    leaves: Number(hitung?.leaves ?? 0),
    total: 0,
  }
  dampak.total = dampak.hadir + dampak.izin + dampak.alfa + dampak.leaves

  if (!force) {
    /* 409 dengan rincian: layar memakainya untuk menyebut angka sebenarnya. */
    throw createError({
      statusCode: 409,
      statusMessage: ringkas(ev.title, dampak),
      data: { needsConfirm: true, event: { id, title: ev.title, dateLabel: formatDateShort(ev.eventDate) }, dampak },
    })
  }

  await db.delete(schema.events).where(eq(schema.events.id, id))

  return {
    ok: true as const,
    deleted: { id, title: ev.title },
    /* Yang ikut terhapus oleh ON DELETE CASCADE. */
    dampak,
  }
})

function ringkas(title: string, d: Dampak): string {
  if (d.total === 0) return `"${title}" belum punya catatan apa pun dan aman dihapus. Konfirmasi dulu.`

  const bagian: string[] = []
  if (d.hadir) bagian.push(`${d.hadir} catatan hadir`)
  if (d.izin) bagian.push(`${d.izin} izin tercatat`)
  if (d.alfa) bagian.push(`${d.alfa} alfa`)
  if (d.leaves) bagian.push(`${d.leaves} pengajuan izin`)
  return `"${title}" sudah punya ${bagian.join(', ')}. Menghapusnya ikut menghapus semua itu `
    + 'dan mengubah poin serta jumlah alfa beswan yang bersangkutan. Konfirmasi dulu.'
}
