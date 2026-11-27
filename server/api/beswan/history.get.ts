import { and, desc, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireUser } from '~~/server/utils/auth'
import { CATEGORY_MATRIX, calcLatenessPoints } from '~~/server/utils/points'
import { formatClock, formatDateShort } from '~~/server/utils/time'

/* ===========================================================================
   RIWAYAT KEGIATAN & RINCIAN POIN - server-side pagination 15 baris/halaman
   (PRD Bagian 3 poin 3: respons JSON tetap < 50 KB)
   =========================================================================== */

const PAGE_SIZE = 15

export default defineEventHandler(async (event) => {
  const session = await requireUser(event)
  const q = getQuery(event)
  const page = Math.max(1, Number.parseInt(String(q.page ?? '1'), 10) || 1)
  const filter = String(q.status ?? 'SEMUA').toUpperCase()

  const db = useDb()

  const statusCond = ['HADIR', 'IZIN', 'ALFA'].includes(filter)
    ? eq(schema.attendances.status, filter as 'HADIR' | 'IZIN' | 'ALFA')
    : undefined

  const where = and(eq(schema.attendances.userId, session.sub), statusCond)

  const [{ total }] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(schema.attendances)
    .where(where)

  const rows = await db.select({
    id: schema.attendances.id,
    status: schema.attendances.status,
    checkedInAt: schema.attendances.checkedInAt,
    lateMinutes: schema.attendances.lateMinutes,
    isIncomplete: schema.attendances.isIncomplete,
    emergencyExempt: schema.attendances.emergencyExempt,
    pointsEarned: schema.attendances.pointsEarned,
    method: schema.attendances.method,
    note: schema.attendances.note,
    eventId: schema.events.id,
    title: schema.events.title,
    category: schema.events.category,
    basePoints: schema.events.basePoints,
    eventDate: schema.events.eventDate,
    startTime: schema.events.startTime,
    location: schema.events.location,
  })
    .from(schema.attendances)
    .innerJoin(schema.events, eq(schema.events.id, schema.attendances.eventId))
    .where(where)
    .orderBy(desc(schema.events.eventDate), desc(schema.events.startTime))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE)

  const items = rows.map((r) => {
    const spec = CATEGORY_MATRIX[r.category]
    const lateness = r.status === 'HADIR'
      ? calcLatenessPoints(r.basePoints, r.lateMinutes)
      : null

    return {
      id: r.id,
      eventId: r.eventId,
      title: r.title,
      category: r.category,
      categoryLabel: spec?.short ?? r.category,
      eventDate: r.eventDate,
      dateLabel: formatDateShort(r.eventDate),
      startTime: r.startTime.slice(0, 5),
      location: r.location,
      status: r.status,
      checkedInAt: r.checkedInAt,
      clock: formatClock(r.checkedInAt),
      lateMinutes: r.lateMinutes,
      latenessTier: lateness?.tier ?? null,
      latenessLabel: lateness?.label ?? null,
      isIncomplete: r.isIncomplete,
      emergencyExempt: r.emergencyExempt,
      basePoints: r.basePoints,
      points: Number(r.pointsEarned),
      method: r.method,
      note: r.note,
    }
  })

  return {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    hasMore: page * PAGE_SIZE < total,
  }
})
