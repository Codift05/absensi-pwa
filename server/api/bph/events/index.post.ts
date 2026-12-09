import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { CATEGORY_MATRIX, type EventCategory } from '~~/server/utils/points'
import { DEFAULT_RADIUS_METERS, isOnlineCategory, isValidCoords, normalizeRadius } from '~~/server/utils/geo'
import { generateSecret, generateSessionPin } from '~~/server/utils/totp'

/* ===========================================================================
   MANAJEMEN AGENDA - poin dasar & penalti alfa ditetapkan otomatis dari
   Matriks Bobot Poin Pasal 13; kunci TOTP dan PIN Sesi dibuat di server.
   =========================================================================== */

interface Body {
  title?: string
  description?: string
  category?: EventCategory
  eventDate?: string
  startTime?: string
  endTime?: string
  location?: string
  requireLocation?: boolean
  latitude?: number | null
  longitude?: number | null
  radiusMeters?: number
  authMode?: 'QR' | 'PIN'
  openNow?: boolean
}

export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const body = await readBody<Body>(event)

  const title = String(body?.title ?? '').trim()
  const category = body?.category as EventCategory
  const eventDate = String(body?.eventDate ?? '').trim()
  const startTime = String(body?.startTime ?? '').trim()

  if (!title) throw createError({ statusCode: 400, statusMessage: 'Nama agenda wajib diisi.' })
  if (!CATEGORY_MATRIX[category]) {
    throw createError({ statusCode: 400, statusMessage: 'Kategori kegiatan tidak valid.' })
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    throw createError({ statusCode: 400, statusMessage: 'Tanggal kegiatan tidak valid.' })
  }
  if (!/^\d{2}:\d{2}$/.test(startTime)) {
    throw createError({ statusCode: 400, statusMessage: 'Jam mulai tidak valid.' })
  }

  const spec = CATEGORY_MATRIX[category]
  const requireLocation = !isOnlineCategory(category) && Boolean(body?.requireLocation)
  const latitude = requireLocation && isValidCoords(body?.latitude, body?.longitude) ? body!.latitude! : null
  const longitude = requireLocation && isValidCoords(body?.latitude, body?.longitude) ? body!.longitude! : null
  const radiusMeters = requireLocation ? normalizeRadius(body?.radiusMeters) : DEFAULT_RADIUS_METERS

  if (requireLocation && (latitude === null || longitude === null)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Titik koordinat lokasi wajib diisi jika batas jarak GPS diaktifkan.',
    })
  }

  const db = useDb()

  const [row] = await db.insert(schema.events).values({
    title,
    description: String(body?.description ?? '').trim() || null,
    category,
    basePoints: spec.base,
    alfaPenalty: spec.alfa,
    eventDate,
    startTime: `${startTime}:00`,
    endTime: /^\d{2}:\d{2}$/.test(String(body?.endTime ?? '')) ? `${body!.endTime}:00` : null,
    location: String(body?.location ?? '').trim() || null,
    requireLocation,
    latitude,
    longitude,
    radiusMeters,
    authMode: body?.authMode === 'PIN' ? 'PIN' : 'QR',
    secretKey: generateSecret(),
    sessionPin: generateSessionPin(),
    status: body?.openNow ? 'OPEN' : 'UPCOMING',
    createdBy: session.sub,
  }).returning()

  return { ok: true, event: row }
})
