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
    requireLocation: schema.events.requireLocation,
    radiusMeters: schema.events.radiusMeters,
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
        /* Aturannya sama persis dengan Total Poin di recapBeswan: kegiatan
           yang sedang dibuka ikut dihitung, tetapi potongan ALFA-nya belum,
           karena beswan masih bisa memindai. Kalau grafik ini memakai aturan
           berbeda, angkanya tidak akan cocok dengan kartu Total Poin. */
        COALESCE(SUM(a.points_earned) FILTER (
          WHERE e.status = 'CLOSED' OR a.status <> 'ALFA'
        ), 0)::numeric                                       AS poin,
        COUNT(*) FILTER (WHERE a.status = 'HADIR')::int      AS hadir
      FROM attendances a
      JOIN events e ON e.id = a.event_id
      WHERE a.user_id = ${session.sub} AND e.status <> 'UPCOMING'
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

  /* --- Grafik area: pastikan minimal 4 bulan berurutan agar kurva mulus --- */
  const rawList = readRows<{ bulan: string; poin: string; hadir: number }>(chartRows)
  const byMonth = new Map(rawList.map(r => [r.bulan, { poin: Number(r.poin), hadir: Number(r.hadir) }]))
  const currentYm = todayWita().slice(0, 7)
  const latestYm = rawList[0]?.bulan && rawList[0].bulan > currentYm ? rawList[0].bulan : currentYm
  const [yStr, mStr] = latestYm.split('-')
  const endY = Number(yStr)
  const endM = Number(mStr)
  const span = Math.max(4, Math.min(6, rawList.length))
  const chart: { bulan: string; label: string; poin: number; hadir: number }[] = []
  for (let offset = span - 1; offset >= 0; offset--) {
    const d = new Date(Date.UTC(endY, endM - 1 - offset, 1))
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    const hit = byMonth.get(ym)
    chart.push({
      bulan: ym,
      label: monthShort(ym),
      poin: hit?.poin ?? 0,
      hadir: hit?.hadir ?? 0,
    })
  }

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
