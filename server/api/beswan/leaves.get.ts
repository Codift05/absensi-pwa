import { and, asc, desc, eq, gte, ne, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireUser } from '~~/server/utils/auth'
import { MAX_LEAVE_QUOTA, CATEGORY_MATRIX } from '~~/server/utils/points'
import { todayWita, formatDateShort } from '~~/server/utils/time'

/* ===========================================================================
   MODUL PENGAJUAN IZIN - daftar pengajuan + sisa kuota (Pasal 9 Ayat 6)
   =========================================================================== */

export default defineEventHandler(async (event) => {
  const session = await requireUser(event)
  const db = useDb()

  const rows = await db.select({
    id: schema.leaveRequests.id,
    leaveType: schema.leaveRequests.leaveType,
    reason: schema.leaveRequests.reason,
    letterUrl: schema.leaveRequests.letterUrl,
    approvalStatus: schema.leaveRequests.approvalStatus,
    reviewNote: schema.leaveRequests.reviewNote,
    reviewedAt: schema.leaveRequests.reviewedAt,
    createdAt: schema.leaveRequests.createdAt,
    eventId: schema.events.id,
    title: schema.events.title,
    category: schema.events.category,
    eventDate: schema.events.eventDate,
    startTime: schema.events.startTime,
  })
    .from(schema.leaveRequests)
    .innerJoin(schema.events, eq(schema.events.id, schema.leaveRequests.eventId))
    .where(eq(schema.leaveRequests.userId, session.sub))
    .orderBy(desc(schema.leaveRequests.createdAt))
    .limit(40)

  const [{ used }] = await db
    .select({ used: sql<number>`COUNT(*)::int` })
    .from(schema.leaveRequests)
    .where(and(
      eq(schema.leaveRequests.userId, session.sub),
      eq(schema.leaveRequests.approvalStatus, 'APPROVED'),
    ))

  const [pemohon] = await db
    .select({ isComdev: schema.users.isComdev })
    .from(schema.users)
    .where(eq(schema.users.id, session.sub))
    .limit(1)
  const bebasKuota = Boolean(pemohon?.isComdev)

  /* Agenda yang masih bisa diajukan izin (belum ditutup, belum pernah diajukan) */
  const existingIds = new Set(rows.map(r => r.eventId))
  const openable = await db.select({
    id: schema.events.id,
    title: schema.events.title,
    category: schema.events.category,
    eventDate: schema.events.eventDate,
    startTime: schema.events.startTime,
    location: schema.events.location,
    status: schema.events.status,
  })
    .from(schema.events)
    .where(and(
      ne(schema.events.status, 'CLOSED'),
      gte(schema.events.eventDate, todayWita()),
    ))
    .orderBy(asc(schema.events.eventDate), asc(schema.events.startTime))
    .limit(30)

  /* Agenda yang presensinya sudah tercatat HADIR tidak perlu izin lagi. */
  const attended = await db.select({ eventId: schema.attendances.eventId })
    .from(schema.attendances)
    .where(and(
      eq(schema.attendances.userId, session.sub),
      eq(schema.attendances.status, 'HADIR'),
    ))
  const attendedIds = new Set(attended.map(a => a.eventId))

  const today = todayWita()

  return {
    /*
     * COMDEV tidak terikat kuota: max dan remaining bernilai null, yang dibaca
     * layar sebagai tak terbatas. remaining null penting agar tombol Ajukan
     * tidak pernah terkunci bagi mereka.
     */
    quota: bebasKuota
      ? { used, max: null, remaining: null }
      : { used, max: MAX_LEAVE_QUOTA, remaining: Math.max(0, MAX_LEAVE_QUOTA - used) },
    items: rows.map(r => ({
      ...r,
      startTime: r.startTime.slice(0, 5),
      dateLabel: formatDateShort(r.eventDate),
      categoryLabel: CATEGORY_MATRIX[r.category]?.short ?? r.category,
    })),
    selectableEvents: openable
      .filter(e => !existingIds.has(e.id) && !attendedIds.has(e.id))
      .map(e => ({
        ...e,
        startTime: e.startTime.slice(0, 5),
        dateLabel: formatDateShort(e.eventDate),
        categoryLabel: CATEGORY_MATRIX[e.category]?.short ?? e.category,
        /* Izin pada hari-H hanya untuk alasan darurat */
        isToday: e.eventDate === today,
        suggestedType: e.eventDate === today ? 'DARURAT_HARI_H' : 'REGULER_H1',
      })),
  }
})
