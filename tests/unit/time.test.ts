import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  eventStartAt,
  formatClock,
  formatDateLong,
  formatDateShort,
  periodStartYear,
  todayWita,
} from '~~/server/utils/time'

describe('time utils (WITA Asia/Makassar)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('menggabungkan event_date dan start_time menjadi Date WITA (+08:00)', () => {
    const d1 = eventStartAt('2026-10-15', '09:30')
    const d2 = eventStartAt('2026-10-15', '09:30:00')
    expect(d1.toISOString()).toBe('2026-10-15T01:30:00.000Z')
    expect(d2.getTime()).toBe(d1.getTime())
  })

  it('mengembalikan tanggal hari ini menurut zona WITA', () => {
    vi.useFakeTimers()
    // 2026-10-15 17:00 UTC = 2026-10-16 01:00 WITA
    vi.setSystemTime(new Date('2026-10-15T17:00:00Z'))
    expect(todayWita()).toBe('2026-10-16')
  })

  it('memformat jam WITA dengan titik dua dan menangani nilai kosong', () => {
    expect(formatClock(null)).toBe('-')
    expect(formatClock(undefined)).toBe('-')
    expect(formatClock('2026-10-15T01:45:00Z')).toBe('09:45')
  })

  it('memformat tanggal panjang dan pendek dalam locale id-ID WITA', () => {
    expect(formatDateShort('2026-10-15')).toContain('2026')
    expect(formatDateLong('2026-10-15')).toContain('Oktober')
  })

  it('menentukan tahun awal periode kepengurusan (dimulai September WITA)', () => {
    expect(periodStartYear(new Date('2026-08-31T15:00:00Z'))).toBe(2025)
    // 2026-08-31 16:00 UTC = 2026-09-01 00:00 WITA
    expect(periodStartYear(new Date('2026-08-31T16:00:00Z'))).toBe(2026)
    expect(periodStartYear(new Date('2027-02-10T02:00:00Z'))).toBe(2026)
  })
})
