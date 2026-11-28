import { and, asc, eq, gt, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { formatClock } from '~~/server/utils/time'

/* ===========================================================================
   LIVE FEED KEHADIRAN - Smart Polling dengan delta fetch tiap 5 detik.
   Klien mengirim `since` (ISO) sehingga hanya baris baru yang dikembalikan.
   =========================================================================== */

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const q = getQuery(event)
  const sinceRaw = String(q.since ?? '').trim()
  const since = sinceRaw ? new Date(sinceRaw) : null
  const db = useDb()

  /* Endpoint ini dipanggil setiap 5 detik selama presensi berlangsung, jadi
     ia yang paling sering menyentuh database. Ketiga kuerinya tidak saling
     bergantung, sehingga dijalankan serentak: satu perjalanan ke Neon,
     bukan tiga. */
  const [rows, countRows, activeRows] = await Promise.all([
    db.select({
      id: schema.attendances.id,
      checkedInAt: schema.attendances.checkedInAt,
      lateMinutes: schema.attendances.lateMinutes,
      pointsEarned: schema.attendances.pointsEarned,
      method: schema.attendances.method,
      fullName: schema.users.fullName,
      noReg: schema.users.noReg,
    })
      .from(schema.attendances)
      .innerJoin(schema.users, eq(schema.users.id, schema.attendances.userId))
      .where(and(
        eq(schema.attendances.eventId, id),
        eq(schema.attendances.status, 'HADIR'),
        since && !Number.isNaN(since.getTime())
          ? gt(schema.attendances.checkedInAt, since)
          : undefined,
      ))
      .orderBy(asc(schema.attendances.checkedInAt))
      .limit(80),

    db.select({
      hadir: sql<number>`COUNT(*) FILTER (WHERE ${schema.attendances.status} = 'HADIR')::int`,
      izin: sql<number>`COUNT(*) FILTER (WHERE ${schema.attendances.status} = 'IZIN')::int`,
      tepat: sql<number>`COUNT(*) FILTER (WHERE ${schema.attendances.status} = 'HADIR' AND ${schema.attendances.lateMinutes} <= 30)::int`,
      telat: sql<number>`COUNT(*) FILTER (WHERE ${schema.attendances.status} = 'HADIR' AND ${schema.attendances.lateMinutes} > 30)::int`,
    })
      .from(schema.attendances)
      .where(eq(schema.attendances.eventId, id)),

    db.select({ totalActive: sql<number>`COUNT(*)::int` })
      .from(schema.users)
      .where(eq(schema.users.isActive, true)),
  ])

  const counts = countRows[0]!
  const totalActive = activeRows[0]!.totalActive

  return {
    now: new Date().toISOString(),
    counts: { ...counts, totalActive },
    entries: rows.map(r => ({
      id: r.id,
      fullName: r.fullName,
      noReg: r.noReg,
      checkedInAt: r.checkedInAt,
      clock: formatClock(r.checkedInAt),
      lateMinutes: r.lateMinutes,
      onTime: r.lateMinutes <= 30,
      points: Number(r.pointsEarned),
      method: r.method,
    })),
  }
})
