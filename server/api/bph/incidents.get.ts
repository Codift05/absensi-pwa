import { desc, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { formatDateShort } from '~~/server/utils/time'

const PAGE_SIZE = 15

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const page = Math.max(1, Number.parseInt(String(getQuery(event).page ?? '1'), 10) || 1)
  const db = useDb()

  const [{ total }] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(schema.incidentReports)

  const rows = await db.select({
    id: schema.incidentReports.id,
    incidentDate: schema.incidentReports.incidentDate,
    location: schema.incidentReports.location,
    chronology: schema.incidentReports.chronology,
    evidenceNotes: schema.incidentReports.evidenceNotes,
    isCounseled: schema.incidentReports.isCounseled,
    createdAt: schema.incidentReports.createdAt,
    fullName: schema.users.fullName,
    noReg: schema.users.noReg,
    userId: schema.users.id,
  })
    .from(schema.incidentReports)
    .innerJoin(schema.users, eq(schema.users.id, schema.incidentReports.userId))
    .orderBy(desc(schema.incidentReports.incidentDate))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE)

  return {
    items: rows.map(r => ({ ...r, dateLabel: formatDateShort(r.incidentDate) })),
    page, pageSize: PAGE_SIZE, total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    hasMore: page * PAGE_SIZE < total,
  }
})
