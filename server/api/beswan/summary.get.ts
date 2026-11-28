import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireUser } from '~~/server/utils/auth'
import { recapBeswan, resolvePeriod, readRows } from '~~/server/utils/stats'
import { CATEGORY_MATRIX } from '~~/server/utils/points'
import { todayWita, formatClock, formatDateShort } from '~~/server/utils/time'

/* ===========================================================================
   BERANDA BESWAN - kartu agenda aktif + Grid Ringkasan 2x2 + grafik bulanan
   =========================================================================== */

export default defineEventHandler(async (event) => {
  const session = await requireUser(event)
  const query = getQuery(event)
  const period = resolvePeriod(query.quarter as string | undefined)
  const db = useDb()

  /* Rekap, agenda terbuka, agenda berikutnya, dan grafik tidak saling
     bergantung. Satu-satunya yang menunggu adalah pencarian presensi pada
     agenda terbuka, karena ia butuh daftar id-nya lebih dulu.
     Hasilnya: 6 perjalanan berurutan ke Neon menjadi 2 gelombang. */
  const [recapRows, openEvents, upcoming, chartRows] = await Promise.all([
    recapBeswan(period, session.sub),

    db.select({
    id: schema.events.id,
    title: schema.events.title,
    category: schema.events.category,
    basePoints: schema.events.basePoints,
    eventDate: schema.events.eventDate,
    startTime: schema.events.startTime,
    endTime: schema.events.endTime,
    location: schema.events.location,
    authMode: schema.events.authMode,
  })
      .from(schema.events)
      .where(eq(schema.events.status, 'OPEN'))
      .orderBy(asc(schema.events.startTime))
      .limit(3),

    db.select({
      id: schema.events.id,
      title: schema.events.title,
      category: schema.events.category,
      eventDate: schema.events.eventDate,
      startTime: schema.events.startTime,
      location: schema.events.location,
    })
      .from(schema.events)
      .where(and(eq(schema.events.status, 'UPCOMING'), gte(schema.events.eventDate, todayWita())))
      .orderBy(asc(schema.events.eventDate), asc(schema.events.startTime))
      .limit(3),

    db.execute(sql`
      SELECT
        to_char(e.event_date, 'YYYY-MM')                     AS bulan,
        COALESCE(SUM(a.points_earned), 0)::numeric           AS poin,
        COUNT(*) FILTER (WHERE a.status = 'HADIR')::int      AS hadir
      FROM attendances a
      JOIN events e ON e.id = a.event_id
      WHERE a.user_id = ${session.sub} AND e.status = 'CLOSED'
      GROUP BY 1
      ORDER BY 1 DESC
      LIMIT 6
    `),
  ])

  const recap = recapRows[0]

  /* --- Presensi yang sudah tercatat pada agenda terbuka tsb --- */
  const openIds = openEvents.map(e => e.id)
  const already = openIds.length
    ? await db.select({
        eventId: schema.attendances.eventId,
        status: schema.attendances.status,
        checkedInAt: schema.attendances.checkedInAt,
        pointsEarned: schema.attendances.pointsEarned,
      })
      .from(schema.attendances)
      .where(and(
        eq(schema.attendances.userId, session.sub),
        inArray(schema.attendances.eventId, openIds),
      ))
    : []

  const activeEvents = openEvents.map((e) => {
    const mine = already.find(a => a.eventId === e.id)
    return {
      ...e,
      categoryLabel: CATEGORY_MATRIX[e.category]?.short ?? e.category,
      myStatus: mine?.status ?? null,
      myCheckedInAt: mine?.checkedInAt ?? null,
      myClock: formatClock(mine?.checkedInAt ?? null),
      myPoints: mine ? Number(mine.pointsEarned) : null,
    }
  })

  /* --- Grafik batang membulat: poin per bulan (6 bulan terakhir) --- */
  const chart = readRows<{ bulan: string; poin: string; hadir: number }>(chartRows).reverse().map(r => ({
    bulan: r.bulan,
    label: monthShort(r.bulan),
    poin: Number(r.poin),
    hadir: Number(r.hadir),
  }))

  return {
    period,
    recap,
    activeEvents,
    upcoming: upcoming.map(u => ({
      ...u,
      startTime: u.startTime.slice(0, 5),
      dateLabel: formatDateShort(u.eventDate),
      categoryLabel: CATEGORY_MATRIX[u.category]?.short ?? u.category,
    })),
    chart,
  }
})

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
function monthShort(ym: string): string {
  const m = Number(ym.slice(5, 7))
  return MONTHS[m - 1] ?? ym
}
