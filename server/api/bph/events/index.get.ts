import { desc, ilike, or, sql, and } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { CATEGORY_MATRIX } from '~~/server/utils/points'
import { formatDateShort } from '~~/server/utils/time'

const PAGE_SIZE = 15

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const q = getQuery(event)
  const page = Math.max(1, Number.parseInt(String(q.page ?? '1'), 10) || 1)
  const search = String(q.q ?? '').trim()
  const status = String(q.status ?? '').toUpperCase()

  const db = useDb()

  const where = and(
    search ? or(ilike(schema.events.title, `%${search}%`), ilike(schema.events.location, `%${search}%`)) : undefined,
    ['UPCOMING', 'OPEN', 'CLOSED'].includes(status)
      ? sql`${schema.events.status} = ${status}`
      : undefined,
  )

  const [{ total }] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(schema.events)
    .where(where)

  const rows = await db.select({
    id: schema.events.id,
    title: schema.events.title,
    category: schema.events.category,
    basePoints: schema.events.basePoints,
    alfaPenalty: schema.events.alfaPenalty,
    eventDate: schema.events.eventDate,
    startTime: schema.events.startTime,
    endTime: schema.events.endTime,
    location: schema.events.location,
    authMode: schema.events.authMode,
    status: schema.events.status,
    hadir: sql<number>`(SELECT COUNT(*)::int FROM attendances a WHERE a.event_id = ${schema.events.id} AND a.status = 'HADIR')`,
    izin: sql<number>`(SELECT COUNT(*)::int FROM attendances a WHERE a.event_id = ${schema.events.id} AND a.status = 'IZIN')`,
    alfa: sql<number>`(SELECT COUNT(*)::int FROM attendances a WHERE a.event_id = ${schema.events.id} AND a.status = 'ALFA')`,
  })
    .from(schema.events)
    .where(where)
    .orderBy(desc(schema.events.eventDate), desc(schema.events.startTime))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE)

  return {
    items: rows.map(r => ({
      ...r,
      startTime: r.startTime.slice(0, 5),
      endTime: r.endTime?.slice(0, 5) ?? null,
      dateLabel: formatDateShort(r.eventDate),
      categoryLabel: CATEGORY_MATRIX[r.category]?.short ?? r.category,
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    hasMore: page * PAGE_SIZE < total,
  }
})
