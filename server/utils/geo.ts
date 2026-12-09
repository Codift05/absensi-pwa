import type { EventCategory } from './points'
import { eventStartAt } from './time'

/* ===========================================================================
   LOKASI GPS (OPSIONAL) & JAM MASUK MANDIRI BESWAN
   =========================================================================== */

export const DEFAULT_RADIUS_METERS = 500
export const MIN_RADIUS_METERS = 50
export const MAX_RADIUS_METERS = 5000

const ONLINE_CATEGORIES = new Set<EventCategory>(['PAGUYUBAN_ON', 'RAPAT_ON'])

/** Kegiatan daring tidak pernah mewajibkan validasi jarak GPS. */
export function isOnlineCategory(category: EventCategory): boolean {
  return ONLINE_CATEGORIES.has(category)
}

export function isValidCoords(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number'
    && typeof lng === 'number'
    && Number.isFinite(lat)
    && Number.isFinite(lng)
    && lat >= -90 && lat <= 90
    && lng >= -180 && lng <= 180
  )
}

export function normalizeRadius(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return DEFAULT_RADIUS_METERS
  return Math.max(MIN_RADIUS_METERS, Math.min(MAX_RADIUS_METERS, Math.round(n)))
}

/** Jarak permukaan bumi (Haversine) dalam satuan meter bulat. */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a
    = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c)
}

/**
 * Ekstrak koordinat dari input manual `"lat, lng"` atau tautan Google Maps
 * (`@lat,lng`, `q=lat,lng`, `!3dlat!4dlng`).
 */
export function parseCoordsInput(raw: string): { lat: number; lng: number } | null {
  const s = raw.trim()
  if (!s) return null

  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ]

  for (const re of patterns) {
    const m = re.exec(s)
    if (m) {
      const lat = Number.parseFloat(m[1]!)
      const lng = Number.parseFloat(m[2]!)
      if (isValidCoords(lat, lng)) return { lat, lng }
    }
  }
  return null
}

/**
 * Validasi jam masuk mandiri (`HH:MM` WITA) pada tanggal kegiatan.
 * - Wajib format 24-jam valid (`00:00`–`23:59`).
 * - Tidak boleh melebihi waktu sekarang (+2 menit toleransi jitter jam perangkat).
 */
export function parseArrivalTimeWita(
  eventDate: string,
  arrivedAt: string,
  now: Date = new Date(),
): { date: Date } | { error: string } {
  const clean = arrivedAt.trim()
  const m = /^(\d{2}):(\d{2})$/.exec(clean)
  if (!m) {
    return { error: 'Format jam masuk tidak valid. Gunakan format HH:MM (mis. 09:15).' }
  }
  const hh = Number(m[1])
  const mm = Number(m[2])
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return { error: 'Jam masuk harus di antara 00:00 sampai 23:59 WITA.' }
  }

  const date = eventStartAt(eventDate, `${clean}:00`)
  if (Number.isNaN(date.getTime())) {
    return { error: 'Tanggal atau jam masuk tidak valid.' }
  }

  const JITTER_MS = 2 * 60 * 1000
  if (date.getTime() > now.getTime() + JITTER_MS) {
    return { error: 'Jam masuk tidak boleh melebihi waktu sekarang.' }
  }

  return { date }
}
