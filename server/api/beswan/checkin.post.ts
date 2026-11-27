import { and, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireUser } from '~~/server/utils/auth'
import { parseQrPayload, verifyTotp, safeEqual } from '~~/server/utils/totp'
import { calcAttendancePoints } from '~~/server/utils/points'
import { eventStartAt, todayWita, formatClock } from '~~/server/utils/time'

/* ===========================================================================
   MESIN PRESENSI - Dynamic QR (TOTP 20 detik) & PIN Sesi 6 digit
   Anti titip absen tanpa foto selfie maupun GPS.
   Double-submit dicegah lewat UNIQUE INDEX (user_id, event_id) + ON CONFLICT.
   =========================================================================== */

interface Body {
  mode: 'QR' | 'PIN'
  payload?: string
  pin?: string
}

export default defineEventHandler(async (event) => {
  const session = await requireUser(event)
  const body = await readBody<Body>(event)
  const db = useDb()

  const mode = body?.mode === 'PIN' ? 'PIN' : 'QR'
  let row: typeof schema.events.$inferSelect | undefined

  if (mode === 'QR') {
    const parsed = parseQrPayload(String(body?.payload ?? ''))
    if (!parsed) {
      throw createError({ statusCode: 400, statusMessage: 'Kode QR tidak dikenali. Pastikan memindai layar panitia.' })
    }

    ;[row] = await db.select().from(schema.events)
      .where(eq(schema.events.id, parsed.eventId)).limit(1)

    if (!row) throw createError({ statusCode: 404, statusMessage: 'Agenda tidak ditemukan.' })
    assertOpen(row)

    if (!verifyTotp(row.secretKey, parsed.token)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Kode QR sudah kedaluwarsa (berganti tiap 20 detik). Pindai ulang layar panitia.',
      })
    }
  } else {
    const pin = String(body?.pin ?? '').trim()
    if (!/^\d{6}$/.test(pin)) {
      throw createError({ statusCode: 400, statusMessage: 'PIN harus 6 digit angka.' })
    }

    const open = await db.select().from(schema.events)
      .where(and(eq(schema.events.status, 'OPEN'), eq(schema.events.eventDate, todayWita())))

    row = open.find(e => safeEqual(e.sessionPin, pin))
    if (!row) {
      throw createError({ statusCode: 400, statusMessage: 'PIN Sesi tidak cocok dengan agenda yang sedang dibuka.' })
    }
    assertOpen(row)
  }

  /* --- Kalkulasi poin Pasal 13 --- */
  const now = new Date()
  const start = eventStartAt(row.eventDate, row.startTime)
  const lateMinutes = Math.max(0, Math.floor((now.getTime() - start.getTime()) / 60000))
  const { points, lateness } = calcAttendancePoints({ basePoints: row.basePoints, lateMinutes })

  /* --- Tulis presensi (idempoten; izin yang disetujui ditimpa jadi HADIR) --- */
  const inserted = await db.insert(schema.attendances)
    .values({
      userId: session.sub,
      eventId: row.id,
      status: 'HADIR',
      checkedInAt: now,
      lateMinutes,
      pointsEarned: String(points),
      method: mode,
    })
    .onConflictDoUpdate({
      target: [schema.attendances.userId, schema.attendances.eventId],
      set: {
        status: 'HADIR',
        checkedInAt: now,
        lateMinutes,
        pointsEarned: String(points),
        method: mode,
      },
      where: sql`attendances.status <> 'HADIR'`,
    })
    .returning({ id: schema.attendances.id })

  if (inserted.length === 0) {
    const [existing] = await db.select().from(schema.attendances)
      .where(and(
        eq(schema.attendances.userId, session.sub),
        eq(schema.attendances.eventId, row.id),
      )).limit(1)

    throw createError({
      statusCode: 409,
      statusMessage: `Kamu sudah tercatat hadir pada agenda ini pukul ${formatClock(existing?.checkedInAt ?? null)} WITA.`,
    })
  }

  return {
    ok: true,
    event: { id: row.id, title: row.title, category: row.category, startTime: row.startTime },
    checkedInAt: now.toISOString(),
    clock: formatClock(now),
    lateMinutes,
    tier: lateness.tier,
    tierLabel: lateness.label,
    points,
    method: mode,
  }
})

function assertOpen(row: typeof schema.events.$inferSelect) {
  if (row.status === 'UPCOMING') {
    throw createError({ statusCode: 423, statusMessage: 'Presensi untuk agenda ini belum dibuka panitia.' })
  }
  if (row.status === 'CLOSED') {
    throw createError({ statusCode: 423, statusMessage: 'Presensi untuk agenda ini sudah ditutup.' })
  }
}
