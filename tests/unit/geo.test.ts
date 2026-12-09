import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RADIUS_METERS,
  haversineMeters,
  isOnlineCategory,
  isValidCoords,
  normalizeRadius,
  parseArrivalTimeWita,
  parseCoordsInput,
} from '~~/server/utils/geo'

describe('geo & arrival time helpers', () => {
  it('mengenali kategori online vs offline', () => {
    expect(isOnlineCategory('PAGUYUBAN_ON')).toBe(true)
    expect(isOnlineCategory('RAPAT_ON')).toBe(true)
    expect(isOnlineCategory('PAGUYUBAN_OFF')).toBe(false)
    expect(isOnlineCategory('RAPAT_OFF')).toBe(false)
    expect(isOnlineCategory('YAYASAN_CAMP')).toBe(false)
  })

  it('memvalidasi koordinat dan menormalkan radius (50m–5000m, default 500m)', () => {
    expect(isValidCoords(1.4561, 124.8266)).toBe(true)
    expect(isValidCoords(95, 124)).toBe(false)
    expect(isValidCoords(1.4, null)).toBe(false)

    expect(normalizeRadius(undefined)).toBe(DEFAULT_RADIUS_METERS)
    expect(normalizeRadius(10)).toBe(50)
    expect(normalizeRadius(500)).toBe(500)
    expect(normalizeRadius(9999)).toBe(5000)
  })

  it('menghitung jarak Haversine akurat dalam meter', () => {
    // Titik identik = 0 m
    expect(haversineMeters(1.4561, 124.8266, 1.4561, 124.8266)).toBe(0)
    // ~0.001 derajat lintang ≈ 111 meter
    const d111 = haversineMeters(1.4561, 124.8266, 1.4571, 124.8266)
    expect(d111).toBeGreaterThan(100)
    expect(d111).toBeLessThan(125)
    // ~0.01 derajat lintang ≈ 1112 meter (> 500m)
    const d1112 = haversineMeters(1.4561, 124.8266, 1.4661, 124.8266)
    expect(d1112).toBeGreaterThan(1050)
    expect(d1112).toBeLessThan(1180)
  })

  it('mem-parsing koordinat manual maupun tautan Google Maps', () => {
    expect(parseCoordsInput('1.4561, 124.8266')).toEqual({ lat: 1.4561, lng: 124.8266 })
    expect(parseCoordsInput('https://www.google.com/maps/@1.4561,124.8266,17z')).toEqual({ lat: 1.4561, lng: 124.8266 })
    expect(parseCoordsInput('https://maps.google.com/?q=1.4561,124.8266')).toEqual({ lat: 1.4561, lng: 124.8266 })
    expect(parseCoordsInput('teks bukan koordinat')).toBeNull()
  })

  it('memvalidasi jam masuk mandiri WITA dan menolak jam di masa depan', () => {
    // Sekarang: 2026-12-09 10:00 WITA = 02:00 UTC
    const now = new Date('2026-12-09T02:00:00Z')

    const valid = parseArrivalTimeWita('2026-12-09', '09:15', now)
    expect('date' in valid).toBe(true)
    if ('date' in valid) {
      expect(valid.date.toISOString()).toBe('2026-12-09T01:15:00.000Z')
    }

    // Toleransi jitter 1 menit masih diterima
    const jitterOk = parseArrivalTimeWita('2026-12-09', '10:01', now)
    expect('date' in jitterOk).toBe(true)

    // 10 menit di masa depan ditolak
    const future = parseArrivalTimeWita('2026-12-09', '10:10', now)
    expect('error' in future).toBe(true)

    // Format invalid ditolak
    expect('error' in parseArrivalTimeWita('2026-12-09', '25:99', now)).toBe(true)
    expect('error' in parseArrivalTimeWita('2026-12-09', 'abc', now)).toBe(true)
  })
})
