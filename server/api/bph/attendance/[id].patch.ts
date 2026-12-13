import { eq } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { alfaPointsFor, calcAttendancePoints, isPointTier } from '~~/server/utils/points'
import { syncLeaveForAttendance } from '~~/server/utils/leaves'

/* ===========================================================================
   KOREKSI PRESENSI OLEH BPH (Pasal 13 Ayat 4)
   - is_incomplete    : meninggalkan kegiatan sebelum tuntas → poin 50%
   - emergency_exempt : bukti darurat terverifikasi ≤ 1×24 jam → poin kembali 100%
   - status           : koreksi manual HADIR / IZIN / ALFA

   Tingkat poin Ayat 3 yang sudah ditetapkan BPH lewat lembar koreksi ikut
   dibaca di sini. Tanpa itu, sekadar mencentang "tidak tuntas" dari layar
   lain akan mengembalikan poin ke hitungan jam datang dan menghapus
   penetapan yang tadi dilakukan.
   =========================================================================== */

interface Body {
  isIncomplete?: boolean
  emergencyExempt?: boolean
  status?: 'HADIR' | 'IZIN' | 'ALFA'
  note?: string
}

export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody<Body>(event)
  const db = useDb()

  const [row] = await db.select({
    att: schema.attendances,
    basePoints: schema.events.basePoints,
    alfaPenalty: schema.events.alfaPenalty,
    isComdev: schema.users.isComdev,
  })
    .from(schema.attendances)
    .innerJoin(schema.events, eq(schema.events.id, schema.attendances.eventId))
    .innerJoin(schema.users, eq(schema.users.id, schema.attendances.userId))
    .where(eq(schema.attendances.id, id))
    .limit(1)

  if (!row) throw createError({ statusCode: 404, statusMessage: 'Catatan presensi tidak ditemukan.' })

  const att = row.att
  const status = body?.status ?? att.status
  const isIncomplete = body?.isIncomplete ?? att.isIncomplete
  const emergencyExempt = body?.emergencyExempt ?? att.emergencyExempt

  let points: number
  if (status === 'HADIR') {
    points = calcAttendancePoints({
      basePoints: row.basePoints,
      lateMinutes: att.lateMinutes,
      isIncomplete,
      emergencyExempt,
      tier: isPointTier(att.pointsTier) ? att.pointsTier : null,
    }).points
  } else if (status === 'IZIN') {
    points = 0
  } else {
    points = alfaPointsFor({ isComdev: row.isComdev, alfaPenalty: row.alfaPenalty })
  }

  const [updated] = await db.update(schema.attendances).set({
    status,
    isIncomplete,
    emergencyExempt,
    pointsEarned: String(points),
    note: body?.note !== undefined ? (String(body.note).trim() || null) : att.note,
  }).where(eq(schema.attendances.id, id)).returning()

  if (body?.status) {
    await syncLeaveForAttendance({
      userId: att.userId,
      eventId: att.eventId,
      status,
      reason: (body?.note && String(body.note).trim()) || 'Izin dicatat melalui koreksi presensi BPH',
      reviewerId: session.sub,
      now: new Date(),
    })
  }

  return { ok: true, attendance: updated, points }
})
