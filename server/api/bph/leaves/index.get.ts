import { desc, eq, sql, and } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { MAX_LEAVE_QUOTA } from '~~/server/utils/points'
import { formatDateShort } from '~~/server/utils/time'

const PAGE_SIZE = 15

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const q = getQuery(event)
  const page = Math.max(1, Number.parseInt(String(q.page ?? '1'), 10) || 1)
  const status = String(q.status ?? 'PENDING').toUpperCase()
  const db = useDb()

  const where = ['PENDING', 'APPROVED', 'REJECTED'].includes(status)
    ? eq(schema.leaveRequests.approvalStatus, status as 'PENDING' | 'APPROVED' | 'REJECTED')
    : undefined

  const [{ total }] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(schema.leaveRequests)
    .where(where)

  const rows = await db.select({
    id: schema.leaveRequests.id,
    leaveType: schema.leaveRequests.leaveType,
    reason: schema.leaveRequests.reason,
    letterUrl: schema.leaveRequests.letterUrl,
    approvalStatus: schema.leaveRequests.approvalStatus,
    reviewNote: schema.leaveRequests.reviewNote,
    createdAt: schema.leaveRequests.createdAt,
    userId: schema.users.id,
    fullName: schema.users.fullName,
    noReg: schema.users.noReg,
    eventTitle: schema.events.title,
    eventDate: schema.events.eventDate,
    eventStatus: schema.events.status,
    usedQuota: sql<number>`(
      SELECT COUNT(*)::int FROM leave_requests l2
      WHERE l2.user_id = ${schema.users.id} AND l2.approval_status = 'APPROVED'
    )`,
  })
    .from(schema.leaveRequests)
    .innerJoin(schema.users, eq(schema.users.id, schema.leaveRequests.userId))
    .innerJoin(schema.events, eq(schema.events.id, schema.leaveRequests.eventId))
    .where(where)
    .orderBy(desc(schema.leaveRequests.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE)

  return {
    items: rows.map(r => ({
      ...r,
      dateLabel: formatDateShort(r.eventDate),
      quotaLabel: `${r.usedQuota}/${MAX_LEAVE_QUOTA}`,
      quotaFull: r.usedQuota >= MAX_LEAVE_QUOTA,
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    hasMore: page * PAGE_SIZE < total,
  }
})
