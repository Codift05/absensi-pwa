import { and, asc, desc, eq, ne, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { recapBeswan, resolvePeriod } from '~~/server/utils/stats'
import { CATEGORY_MATRIX, arrivalPointsForTier, isPointTier, MAX_LEAVE_QUOTA } from '~~/server/utils/points'
import { formatClock, formatDateShort } from '~~/server/utils/time'

/* ===========================================================================
   BERKAS SATU BESWAN UNTUK BPH

   Menampilkan SETIAP kegiatan yang menjadi tanggungan beswan ini, termasuk
   yang belum punya catatan presensi sama sekali. Tanpa itu, keluhan seperti
   "saya hadir tapi tidak terhitung" tidak bisa ditelusuri, karena justru
   kegiatan tanpa barislah yang paling sering jadi sumber masalah.
   =========================================================================== */

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const period = resolvePeriod(getQuery(event).quarter as string | undefined)
  const db = useDb()

  const [profile, recapRows, rows, leaves] = await Promise.all([
    db.select({
      id: schema.users.id,
      noReg: schema.users.noReg,
      fullName: schema.users.fullName,
      faculty: schema.users.faculty,
      phone: schema.users.phone,
      studyGroup: schema.users.studyGroup,
      memberStatus: schema.users.memberStatus,
      role: schema.users.role,
      position: schema.users.position,
      isComdev: schema.users.isComdev,
      isSuperAdmin: schema.users.isSuperAdmin,
      canManageOrg: schema.users.canManageOrg,
      isActive: schema.users.isActive,
      createdAt: schema.users.createdAt,
    }).from(schema.users).where(eq(schema.users.id, id)).limit(1),

    recapBeswan(period, id),

    /* Semua kegiatan yang sudah berjalan, di-LEFT JOIN dengan presensi
       beswan ini, sehingga kegiatan tanpa catatan tetap muncul. */
    db.select({
      eventId: schema.events.id,
      title: schema.events.title,
      category: schema.events.category,
      basePoints: schema.events.basePoints,
      alfaPenalty: schema.events.alfaPenalty,
      eventDate: schema.events.eventDate,
      startTime: schema.events.startTime,
      eventStatus: schema.events.status,
      attendanceId: schema.attendances.id,
      status: schema.attendances.status,
      checkedInAt: schema.attendances.checkedInAt,
      lateMinutes: schema.attendances.lateMinutes,
      isIncomplete: schema.attendances.isIncomplete,
      emergencyExempt: schema.attendances.emergencyExempt,
      pointsEarned: schema.attendances.pointsEarned,
      pointsTier: schema.attendances.pointsTier,
      method: schema.attendances.method,
      note: schema.attendances.note,
      correctedAt: schema.attendances.correctedAt,
    })
      .from(schema.events)
      .leftJoin(
        schema.attendances,
        and(eq(schema.attendances.eventId, schema.events.id), eq(schema.attendances.userId, id)),
      )
      .where(ne(schema.events.status, 'UPCOMING'))
      .orderBy(desc(schema.events.eventDate), desc(schema.events.startTime)),

    db.select({
      id: schema.leaveRequests.id,
      leaveType: schema.leaveRequests.leaveType,
      reason: schema.leaveRequests.reason,
      letterUrl: schema.leaveRequests.letterUrl,
      approvalStatus: schema.leaveRequests.approvalStatus,
      reviewNote: schema.leaveRequests.reviewNote,
      grantedByBph: schema.leaveRequests.grantedByBph,
      createdAt: schema.leaveRequests.createdAt,
      eventTitle: schema.events.title,
      eventDate: schema.events.eventDate,
    })
      .from(schema.leaveRequests)
      .innerJoin(schema.events, eq(schema.events.id, schema.leaveRequests.eventId))
      .where(eq(schema.leaveRequests.userId, id))
      .orderBy(desc(schema.events.eventDate)),
  ])

  if (!profile[0]) throw createError({ statusCode: 404, statusMessage: 'Beswan tidak ditemukan.' })

  const timeline = rows.map((r) => {
    const tier = isPointTier(r.pointsTier) ? r.pointsTier : null
    const lateness = r.status === 'HADIR'
      ? arrivalPointsForTier({ tier, basePoints: r.basePoints, lateMinutes: r.lateMinutes ?? 0 })
      : null

    return {
      eventId: r.eventId,
      title: r.title,
      categoryLabel: CATEGORY_MATRIX[r.category]?.short ?? r.category,
      basePoints: r.basePoints,
      alfaPenalty: r.alfaPenalty,
      eventDate: r.eventDate,
      dateLabel: formatDateShort(r.eventDate),
      startTime: r.startTime.slice(0, 5),
      eventStatus: r.eventStatus,

      /** null berarti beswan ini sama sekali belum punya catatan di kegiatan tsb. */
      status: r.status,
      attendanceId: r.attendanceId,
      clock: formatClock(r.checkedInAt),
      lateMinutes: r.lateMinutes ?? 0,
      latenessLabel: lateness?.label ?? null,
      isIncomplete: r.isIncomplete ?? false,
      emergencyExempt: r.emergencyExempt ?? false,
      /** null = poin mengikuti jam datang; selain itu ditetapkan BPH. */
      pointsTier: tier,
      points: r.pointsEarned === null ? null : Number(r.pointsEarned),
      method: r.method,
      note: r.note,
      corrected: !!r.correctedAt,
    }
  })

  return {
    profile: profile[0],
    recap: recapRows[0] ?? null,
    period,
    quota: {
      used: recapRows[0]?.leaveUsed ?? 0,
      /* null = tak terbatas, berlaku untuk anggota COMDEV. */
      max: profile[0].isComdev ? null : MAX_LEAVE_QUOTA,
    },
    /** Kegiatan yang belum punya catatan: inilah kandidat utama keluhan. */
    missingCount: timeline.filter(t => t.status === null).length,
    timeline,
    leaves: leaves.map(l => ({ ...l, dateLabel: formatDateShort(l.eventDate) })),
  }
})
