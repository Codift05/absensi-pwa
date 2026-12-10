import { and, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireUser } from '~~/server/utils/auth'
import { parseQrPayload, verifyTotp, safeEqual } from '~~/server/utils/totp'
import { calcAttendancePoints } from '~~/server/utils/points'
import {
  haversineMeters,
  isOnlineCategory,
  isValidCoords,
  parseArrivalTimeWita,
} from '~~/server/utils/geo'
import { eventStartAt, todayWita, formatClock } from '~~/server/utils/time'

/* ===========================================================================
   MESIN PRESENSI - Dynamic QR (TOTP 20 detik) & PIN Sesi 6 digit
   - Beswan mengisi jam masuk sendiri (dibatasi tidak melebihi jam sekarang).
   - Validasi jarak GPS (default 500 m, bisa diatur) bersifat OPSIONAL:
     hanya aktif pada kegiatan offline yang mengaktifkan batas lokasi.
   - Double-submit dicegah lewat UNIQUE INDEX (user_id, event_id) + ON CONFLICT.
   =========================================================================== */

interface Body {
  mode: 'QR' | 'PIN'
  payload?: string
  pin?: string
  /** Jam masuk mandiri beswan dalam format HH:MM WITA. */
  arrivedAt?: string
  latitude?: number
  longitude?: number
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

  /* --- Validasi jarak GPS opsional (hanya offline + toggle aktif) --- */
  const needsGeo
    = row.requireLocation
    && !isOnlineCategory(row.category)
    && isValidCoords(row.latitude, row.longitude)
    && row.radiusMeters > 0

  let checkinLat: number | null = null
  let checkinLng: number | null = null
  let distanceMeters: number | null = null

  if (needsGeo) {
    if (!isValidCoords(body?.latitude, body?.longitude)) {
      throw createError({
        statusCode: 400,
        statusMessage: `Agenda ini memakai batas lokasi GPS (${row.radiusMeters} m). Izinkan akses lokasi pada browser kamu lalu coba lagi.`,
        data: { code: 'LOCATION_REQUIRED', radiusMeters: row.radiusMeters },
      })
    }

    const lat = Number(body.latitude)
    const lng = Number(body.longitude)
    checkinLat = lat
    checkinLng = lng
    distanceMeters = haversineMeters(lat, lng, row.latitude!, row.longitude!)

    if (distanceMeters > row.radiusMeters) {
      throw createError({
        statusCode: 403,
        statusMessage: `Lokasi kamu sekitar ${distanceMeters} m dari titik kegiatan (maksimal ${row.radiusMeters} m). Dekati lokasi kegiatan lalu coba lagi.`,
        data: { code: 'OUT_OF_RANGE', distanceMeters, radiusMeters: row.radiusMeters },
      })
    }
  } else if (isValidCoords(body?.latitude, body?.longitude)) {
    checkinLat = Number(body.latitude)
    checkinLng = Number(body.longitude)
  }

  /* --- Jam masuk mandiri (dibatasi tidak melampaui waktu sekarang) --- */
  const now = new Date()
  let checkedInAt = now
  const arrivedRaw = typeof body?.arrivedAt === 'string' ? body.arrivedAt.trim() : ''
  if (arrivedRaw) {
    const parsedTime = parseArrivalTimeWita(row.eventDate, arrivedRaw, now)
    if ('error' in parsedTime) {
      throw createError({ statusCode: 400, statusMessage: parsedTime.error })
    }
    checkedInAt = parsedTime.date
  }

  /* --- Kalkulasi poin Pasal 13 berdasarkan jam masuk --- */
  const start = eventStartAt(row.eventDate, row.startTime)
  const lateMinutes = Math.max(0, Math.floor((checkedInAt.getTime() - start.getTime()) / 60000))
  const { points, lateness } = calcAttendancePoints({ basePoints: row.basePoints, lateMinutes })

  /* --- Tulis presensi (idempoten; izin yang disetujui ditimpa jadi HADIR) --- */
  const inserted = await db.insert(schema.attendances)
    .values({
      userId: session.sub,
      eventId: row.id,
      status: 'HADIR',
      checkedInAt,
      submittedAt: now,
      checkinLat,
      checkinLng,
      distanceMeters,
      lateMinutes,
      pointsEarned: String(points),
      method: mode,
    })
    .onConflictDoUpdate({
      target: [schema.attendances.userId, schema.attendances.eventId],
      set: {
        status: 'HADIR',
        checkedInAt,
        submittedAt: now,
        checkinLat,
        checkinLng,
        distanceMeters,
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

  /* Bila sebelumnya sempat mengajukan/disetujui izin untuk agenda ini,
     batalkan agar kuota izin tidak ikut terpotong setelah beswan hadir. */
  await db.delete(schema.leaveRequests).where(and(
    eq(schema.leaveRequests.userId, session.sub),
    eq(schema.leaveRequests.eventId, row.id),
  ))

  return {
    ok: true,
    event: { id: row.id, title: row.title, category: row.category, startTime: row.startTime },
    checkedInAt: checkedInAt.toISOString(),
    submittedAt: now.toISOString(),
    clock: formatClock(checkedInAt),
    distanceMeters,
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
