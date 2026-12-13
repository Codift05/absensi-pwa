import { asc, ilike, or, sql, and, eq } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'

const PAGE_SIZE = 20

/* Daftar beswan dengan pencarian nama / No. Reg (debounce 300 ms di klien). */
export default defineEventHandler(async (event) => {
  await requireBph(event)
  const q = getQuery(event)
  const page = Math.max(1, Number.parseInt(String(q.page ?? '1'), 10) || 1)
  const search = String(q.q ?? '').trim()
  const db = useDb()

  const where = and(
    eq(schema.users.isActive, true),
    search
      ? or(ilike(schema.users.fullName, `%${search}%`), ilike(schema.users.noReg, `%${search}%`))
      : undefined,
  )

  const [{ total }] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(schema.users).where(where)

  const items = await db.select({
    id: schema.users.id,
    noReg: schema.users.noReg,
    fullName: schema.users.fullName,
    faculty: schema.users.faculty,
    studyGroup: schema.users.studyGroup,
    memberStatus: schema.users.memberStatus,
    role: schema.users.role,
    position: schema.users.position,
    isComdev: schema.users.isComdev,
    isSuperAdmin: schema.users.isSuperAdmin,
    canManageOrg: schema.users.canManageOrg,
  })
    .from(schema.users).where(where)
    .orderBy(asc(schema.users.fullName))
    .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE)

  return {
    items, page, pageSize: PAGE_SIZE, total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    hasMore: page * PAGE_SIZE < total,
  }
})
