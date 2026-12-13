import { and, desc, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { recapBeswan, resolvePeriod, readRows } from '~~/server/utils/stats'
import { CATEGORY_MATRIX, QUARTER_LIST, STATUS_META } from '~~/server/utils/points'
import { formatDateShort } from '~~/server/utils/time'

/* ===========================================================================
   EXECUTIVE DASHBOARD BPH - filter triwulan, klasifikasi HIJAU/KUNING/MERAH,
   radar SP, antrean izin, dan grafik kehadiran per kegiatan.
   =========================================================================== */

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const q = getQuery(event)
  const period = resolvePeriod(q.quarter as string | undefined)
  const db = useDb()

  /* Kelima sumber data di bawah tidak saling bergantung. Dijalankan
     berurutan, dashboard ini menunggu 7 perjalanan ke Neon (~280 ms dari
     Manado); dijalankan bersamaan, hanya selama yang paling lambat. */
  const [recap, counseled, pendingLeaves, openEvents, chartRows] = await Promise.all([
    recapBeswan(period),

    db.select({
      userId: schema.spCounselings.userId,
      level: schema.spCounselings.level,
      isCounseled: schema.spCounselings.isCounseled,
      note: schema.spCounselings.note,
    }).from(schema.spCounselings),

    db.select({
      id: schema.leaveRequests.id,
      leaveType: schema.leaveRequests.leaveType,
      reason: schema.leaveRequests.reason,
      letterUrl: schema.leaveRequests.letterUrl,
      createdAt: schema.leaveRequests.createdAt,
      userName: schema.users.fullName,
      noReg: schema.users.noReg,
      eventTitle: schema.events.title,
      eventDate: schema.events.eventDate,
    })
      .from(schema.leaveRequests)
      .innerJoin(schema.users, eq(schema.users.id, schema.leaveRequests.userId))
      .innerJoin(schema.events, eq(schema.events.id, schema.leaveRequests.eventId))
      .where(eq(schema.leaveRequests.approvalStatus, 'PENDING'))
      .orderBy(desc(schema.leaveRequests.createdAt))
      .limit(10),

    db.select({
      id: schema.events.id,
      title: schema.events.title,
      category: schema.events.category,
      eventDate: schema.events.eventDate,
      startTime: schema.events.startTime,
      authMode: schema.events.authMode,
    })
      .from(schema.events)
      .where(eq(schema.events.status, 'OPEN'))
      .orderBy(desc(schema.events.startTime)),

    db.execute(sql`
      SELECT e.id, e.title, e.event_date::text AS event_date,
             COUNT(*) FILTER (WHERE a.status = 'HADIR')::int AS hadir,
             (SELECT COUNT(*)::int FROM users WHERE is_active = TRUE) AS total
      FROM events e
      LEFT JOIN attendances a ON a.event_id = e.id
      WHERE e.status = 'CLOSED'
        ${period.from ? sql`AND e.event_date >= ${period.from}` : sql``}
        ${period.to ? sql`AND e.event_date <= ${period.to}` : sql``}
      GROUP BY e.id, e.title, e.event_date
      ORDER BY e.event_date DESC
      LIMIT 6
    `),
  ])

  const classification = {
    HIJAU: recap.filter(r => r.status === 'HIJAU').length,
    KUNING: recap.filter(r => r.status === 'KUNING').length,
    MERAH: recap.filter(r => r.status === 'MERAH').length,
    total: recap.length,
  }

  /* --- Radar SP: beswan yang menyentuh ambang 3x / 6x / 9x Alfa --- */
  const spRadar = recap
    .filter(r => r.spLevel > 0)
    .sort((a, b) => b.spLevel - a.spLevel || b.alfaSp - a.alfaSp)
    .map(r => ({
      userId: r.userId,
      noReg: r.noReg,
      fullName: r.fullName,
      alfa: r.alfa,
      /* Angka yang benar-benar mendasari tingkat SP - lihat BeswanRecap.alfaSp. */
      alfaSp: r.alfaSp,
      spLevel: r.spLevel,
      spLabel: r.spLabel,
      attendancePercent: r.attendancePercent,
      status: r.status,
      isCounseled: counseled.find(c => c.userId === r.userId && c.level === r.spLevel)?.isCounseled ?? false,
      counselNote: counseled.find(c => c.userId === r.userId && c.level === r.spLevel)?.note ?? null,
    }))

  /* --- Grafik batang: kehadiran 6 kegiatan terakhir --- */
  const chart = readRows<{ id: string; title: string; event_date: string; hadir: number; total: number }>(chartRows).reverse().map(r => ({
    id: r.id,
    title: r.title,
    label: formatDateShort(r.event_date).replace(/ \d{4}$/, ''),
    hadir: Number(r.hadir),
    total: Number(r.total),
    percent: Number(r.total) ? Math.round((Number(r.hadir) / Number(r.total)) * 100) : 0,
  }))

  /* Jumlah kegiatan terlaksana sudah dihitung di dalam rekap, jadi tidak
     perlu kueri terpisah yang menanyakan hal yang sama. */
  const totalEvents = recap[0]?.totalEvents ?? 0

  return {
    period,
    quarters: QUARTER_LIST,
    statusMeta: STATUS_META,
    classification,
    totalEvents,
    spRadar,
    pendingLeaves: pendingLeaves.map(l => ({ ...l, dateLabel: formatDateShort(l.eventDate) })),
    openEvents: openEvents.map(e => ({
      ...e,
      startTime: e.startTime.slice(0, 5),
      categoryLabel: CATEGORY_MATRIX[e.category]?.short ?? e.category,
    })),
    chart,
  }
})
