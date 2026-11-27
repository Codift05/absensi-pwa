import { eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { TOTP_PERIOD, TOTP_DIGITS } from '~~/server/utils/totp'
import { CATEGORY_MATRIX } from '~~/server/utils/points'
import { eventStartAt, formatDateLong } from '~~/server/utils/time'

/* ===========================================================================
   LAYAR PROYEKTOR - menyerahkan secret TOTP ke browser panitia agar kode QR
   dihitung 100% di sisi klien (Zero-Query QR Generation, PRD Bagian 3 poin 4).
   Hanya dapat diakses oleh BPH.
   =========================================================================== */

export default defineEventHandler(async (event) => {
  await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const db = useDb()

  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, id)).limit(1)
  if (!ev) throw createError({ statusCode: 404, statusMessage: 'Agenda tidak ditemukan.' })

  const [{ total }] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(schema.users)
    .where(eq(schema.users.isActive, true))

  return {
    event: {
      id: ev.id,
      title: ev.title,
      category: ev.category,
      categoryLabel: CATEGORY_MATRIX[ev.category]?.short ?? ev.category,
      basePoints: ev.basePoints,
      eventDate: ev.eventDate,
      dateLabel: formatDateLong(ev.eventDate),
      startTime: ev.startTime.slice(0, 5),
      endTime: ev.endTime?.slice(0, 5) ?? null,
      location: ev.location,
      authMode: ev.authMode,
      status: ev.status,
      startAtIso: eventStartAt(ev.eventDate, ev.startTime).toISOString(),
    },
    totp: {
      secret: ev.secretKey,
      period: TOTP_PERIOD,
      digits: TOTP_DIGITS,
    },
    sessionPin: ev.sessionPin,
    totalActiveBeswan: total,
    /* Jam server untuk menyelaraskan hitungan TOTP di browser panitia */
    serverTime: Date.now(),
  }
})
