import { describe, expect, it } from 'vitest'
import {
  errMessage,
  fmtPercent,
  fmtPoints,
  fmtPointsSigned,
  greeting,
  initials,
} from '~/utils/format'

describe('client format utils', () => {
  it('memformat poin dengan koma desimal Indonesia', () => {
    expect(fmtPoints(15)).toBe('15')
    expect(fmtPoints(7.5)).toBe('7,5')
    expect(fmtPoints('2.50')).toBe('2,5')
    expect(fmtPoints(null)).toBe('0')
    expect(fmtPoints(undefined)).toBe('0')
    expect(fmtPoints('abc')).toBe('0')
  })

  it('menambahkan tanda + hanya untuk poin positif di fmtPointsSigned', () => {
    expect(fmtPointsSigned(15)).toBe('+15')
    expect(fmtPointsSigned(7.5)).toBe('+7,5')
    expect(fmtPointsSigned(0)).toBe('0')
    expect(fmtPointsSigned(-10)).toBe('-10')
    expect(fmtPointsSigned(null)).toBe('0')
  })

  it('memformat persentase dengan koma desimal Indonesia', () => {
    expect(fmtPercent(70)).toBe('70%')
    expect(fmtPercent(69.9)).toBe('69,9%')
    expect(fmtPercent(null)).toBe('0%')
  })

  it('menghasilkan inisial nama 1 kata, banyak kata, dan kosong', () => {
    expect(initials('')).toBe('?')
    expect(initials('   ')).toBe('?')
    expect(initials('Budi')).toBe('BU')
    expect(initials('Siti Nurhaliza')).toBe('SN')
    expect(initials('Andi Muhammad Rizky Pratama')).toBe('AP')
  })

  it('menghasilkan sapaan sesuai jam WITA', () => {
    // 08:00 WITA = 00:00 UTC
    expect(greeting(new Date('2026-10-15T00:00:00Z'))).toBe('Selamat pagi')
    // 12:00 WITA = 04:00 UTC
    expect(greeting(new Date('2026-10-15T04:00:00Z'))).toBe('Selamat siang')
    // 16:00 WITA = 08:00 UTC
    expect(greeting(new Date('2026-10-15T08:00:00Z'))).toBe('Selamat sore')
    // 20:00 WITA = 12:00 UTC
    expect(greeting(new Date('2026-10-15T12:00:00Z'))).toBe('Selamat malam')
  })

  it('mengekstrak pesan error sesuai prioritas field', () => {
    expect(errMessage({ data: { statusMessage: 'Pesan data' }, statusMessage: 'Status' })).toBe('Pesan data')
    expect(errMessage({ statusMessage: 'Status langsung' })).toBe('Status langsung')
    expect(errMessage({ data: { message: 'Data msg' } })).toBe('Data msg')
    expect(errMessage(new Error('Boom'))).toBe('Boom')
    expect(errMessage({}, 'Fallback')).toBe('Fallback')
  })
})
