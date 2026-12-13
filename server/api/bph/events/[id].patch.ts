import { and, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { readRows } from '~~/server/utils/stats'

/* ===========================================================================
   BUKA / TUTUP PRESENSI
   Saat ditutup, sistem otomatis:
     1. Menandai IZIN bagi beswan dengan pengajuan izin berstatus APPROVED.
     2. Menandai ALFA (poin negatif sesuai kategori) bagi sisanya.
   =========================================================================== */

interface Body {
  action: 'OPEN' | 'CLOSE' | 'REOPEN'
}

interface Result {
  ok: true
  status: 'OPEN' | 'CLOSED'
  markedIzin: number
  markedAlfa: number
  /** Jumlah baris ALFA yang dihapus saat presensi dibuka kembali. */
  clearedAlfa: number
}

export default defineEventHandler(async (event): Promise<Result> => {
  await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody<Body>(event)
  const db = useDb()

  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, id)).limit(1)
  if (!ev) throw createError({ statusCode: 404, statusMessage: 'Agenda tidak ditemukan.' })

  if (body?.action === 'OPEN' || body?.action === 'REOPEN') {
    /*
     * Membuka kembali presensi berarti status ketidakhadiran belum final:
     * beswan yang tadinya ditandai ALFA masih punya kesempatan memindai.
     * Baris ALFA karena itu dihapus, dan akan dibuat ulang otomatis saat
     * agenda ditutup lagi. Hanya ALFA yang disentuh; catatan HADIR dan IZIN
     * dibiarkan utuh karena keduanya hasil tindakan nyata.
     */
    const cleared = await db.delete(schema.attendances)
      .where(and(
        eq(schema.attendances.eventId, id),
        eq(schema.attendances.status, 'ALFA'),
      ))
      .returning({ id: schema.attendances.id })

    await db.update(schema.events)
      .set({ status: 'OPEN', closedAt: null })
      .where(eq(schema.events.id, id))

    return { ok: true, status: 'OPEN', markedIzin: 0, markedAlfa: 0, clearedAlfa: cleared.length }
  }

  if (body?.action !== 'CLOSE') {
    throw createError({ statusCode: 400, statusMessage: 'Aksi tidak dikenali.' })
  }

  /* --- 1. Tandai IZIN untuk pengajuan yang sudah disetujui --- */
  const izin = readRows<{ count: number }>(await db.execute(sql`
    WITH ins AS (
      INSERT INTO attendances (user_id, event_id, status, points_earned)
      SELECT lr.user_id, ${id}::uuid, 'IZIN', 0
      FROM leave_requests lr
      WHERE lr.event_id = ${id}::uuid AND lr.approval_status = 'APPROVED'
      ON CONFLICT (user_id, event_id) DO NOTHING
      RETURNING 1
    )
    SELECT COUNT(*)::int AS count FROM ins
  `))[0]?.count ?? 0

  /* --- 2. Tandai ALFA untuk beswan aktif yang belum punya catatan (lewati untuk kegiatan opsional) --- */
  const isOptional = ev.category === 'YAYASAN_OPSIONAL' || ev.alfaPenalty === 0
  const alfa = isOptional
    ? 0
    : readRows<{ count: number }>(await db.execute(sql`
      WITH ins AS (
        INSERT INTO attendances (user_id, event_id, status, points_earned)
        /*
         * Anggota COMDEV tetap dicatat ALFA supaya kehadirannya terbaca apa
         * adanya di laporan, tetapi tanpa potongan poin: keputusan rapat
         * pengurus membebaskan mereka dari sanksi ketidakhadiran.
         */
        SELECT u.id, ${id}::uuid, 'ALFA',
               CASE WHEN u.is_comdev THEN 0 ELSE ${ev.alfaPenalty} END
        FROM users u
        WHERE u.is_active = TRUE
          AND NOT EXISTS (
            SELECT 1 FROM attendances a
            WHERE a.user_id = u.id AND a.event_id = ${id}::uuid
          )
        ON CONFLICT (user_id, event_id) DO NOTHING
        RETURNING 1
      )
      SELECT COUNT(*)::int AS count FROM ins
    `))[0]?.count ?? 0

  await db.update(schema.events)
    .set({ status: 'CLOSED', closedAt: new Date() })
    .where(eq(schema.events.id, id))

  return { ok: true, status: 'CLOSED', markedIzin: Number(izin), markedAlfa: Number(alfa), clearedAlfa: 0 }
})
