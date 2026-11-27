import { and, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { MAX_LEAVE_QUOTA } from '~~/server/utils/points'

/* ===========================================================================
   VERIFIKASI IZIN OLEH BPH
   Izin yang disetujui bernilai 0 poin dan memotong kuota 8 kali (Pasal 9).
   Bila agenda sudah ditutup, baris ALFA otomatis dikoreksi menjadi IZIN.
   =========================================================================== */

interface Body {
  action: 'APPROVE' | 'REJECT'
  note?: string
}

export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody<Body>(event)
  const db = useDb()

  const [req] = await db.select().from(schema.leaveRequests)
    .where(eq(schema.leaveRequests.id, id)).limit(1)
  if (!req) throw createError({ statusCode: 404, statusMessage: 'Pengajuan izin tidak ditemukan.' })

  const note = String(body?.note ?? '').trim() || null

  if (body?.action === 'REJECT') {
    await db.update(schema.leaveRequests).set({
      approvalStatus: 'REJECTED',
      reviewedBy: session.sub,
      reviewedAt: new Date(),
      reviewNote: note,
    }).where(eq(schema.leaveRequests.id, id))
    return { ok: true, approvalStatus: 'REJECTED' }
  }

  if (body?.action !== 'APPROVE') {
    throw createError({ statusCode: 400, statusMessage: 'Aksi tidak dikenali.' })
  }

  /* Kuota diperiksa ulang saat persetujuan, bukan saat pengajuan. */
  const [{ used }] = await db
    .select({ used: sql<number>`COUNT(*)::int` })
    .from(schema.leaveRequests)
    .where(and(
      eq(schema.leaveRequests.userId, req.userId),
      eq(schema.leaveRequests.approvalStatus, 'APPROVED'),
    ))

  if (used >= MAX_LEAVE_QUOTA) {
    throw createError({
      statusCode: 409,
      statusMessage: `Kuota izin beswan ini sudah penuh (${used}/${MAX_LEAVE_QUOTA}). Persetujuan ditolak sistem.`,
    })
  }

  await db.update(schema.leaveRequests).set({
    approvalStatus: 'APPROVED',
    reviewedBy: session.sub,
    reviewedAt: new Date(),
    reviewNote: note,
  }).where(eq(schema.leaveRequests.id, id))

  /* Sinkronkan baris presensi: ALFA → IZIN bila agenda sudah ditutup. */
  await db.insert(schema.attendances)
    .values({ userId: req.userId, eventId: req.eventId, status: 'IZIN', pointsEarned: '0' })
    .onConflictDoUpdate({
      target: [schema.attendances.userId, schema.attendances.eventId],
      set: { status: 'IZIN', pointsEarned: '0', lateMinutes: 0 },
      where: sql`attendances.status = 'ALFA'`,
    })

  return { ok: true, approvalStatus: 'APPROVED', quota: { used: used + 1, max: MAX_LEAVE_QUOTA } }
})
