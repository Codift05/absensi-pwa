import { describe, expect, it } from 'vitest'
import {
  TOTP_DIGITS,
  TOTP_PERIOD,
  buildQrPayload,
  generateSecret,
  generateSessionPin,
  generateTotp,
  parseQrPayload,
  safeEqual,
  totpCounter,
  totpRemaining,
  verifyTotp,
} from '~~/server/utils/totp'

const TEST_SECRET = '0123456789abcdef0123456789abcdef01234567'

describe('TOTP 20 detik & Dynamic QR', () => {
  it('menghitung counter dan sisa detik dengan periode 20 detik', () => {
    expect(TOTP_PERIOD).toBe(20)
    expect(totpCounter(0)).toBe(0)
    expect(totpCounter(19_999)).toBe(0)
    expect(totpCounter(20_000)).toBe(1)

    expect(totpRemaining(0)).toBe(20)
    expect(totpRemaining(1_000)).toBe(19)
    expect(totpRemaining(19_000)).toBe(1)
  })

  it('menghasilkan token 8 digit deterministik pada timestamp yang sama', () => {
    const at = 1_700_000_000_000
    const token = generateTotp(TEST_SECRET, at)
    expect(token).toMatch(new RegExp(`^\\d{${TOTP_DIGITS}}$`))
    expect(generateTotp(TEST_SECRET, at + 5_000)).toBe(token)
  })

  it('menerima token pada periode aktif dan toleransi ±1 periode, menolak ±2 periode', () => {
    const t0 = 1_700_000_000_000
    const periodMs = TOTP_PERIOD * 1000
    const token = generateTotp(TEST_SECRET, t0)

    expect(verifyTotp(TEST_SECRET, token, t0)).toBe(true)
    expect(verifyTotp(TEST_SECRET, token, t0 + periodMs)).toBe(true)
    expect(verifyTotp(TEST_SECRET, token, t0 - periodMs)).toBe(true)

    expect(verifyTotp(TEST_SECRET, token, t0 + 2 * periodMs)).toBe(false)
    expect(verifyTotp(TEST_SECRET, token, t0 - 2 * periodMs)).toBe(false)
  })

  it('menolak token non-8-digit atau secret berbeda', () => {
    const t0 = 1_700_000_000_000
    const token = generateTotp(TEST_SECRET, t0)

    expect(verifyTotp(TEST_SECRET, '1234567', t0)).toBe(false)
    expect(verifyTotp(TEST_SECRET, '1234abcd', t0)).toBe(false)
    expect(verifyTotp('ffffffffffffffffffffffffffffffffffffffff', token, t0)).toBe(false)
  })

  it('membuat secret 40 hex char dan PIN sesi 6 digit', () => {
    expect(generateSecret()).toMatch(/^[0-9a-f]{40}$/)
    expect(generateSessionPin()).toMatch(/^\d{6}$/)
  })

  it('membandingkan string dengan aman via safeEqual', () => {
    expect(safeEqual('123456', '123456')).toBe(true)
    expect(safeEqual('123456', '123457')).toBe(false)
    expect(safeEqual('123456', '12345')).toBe(false)
  })

  it('membangun dan mem-parsing payload QR PSKSE', () => {
    const uuid = '550E8400-E29B-41D4-A716-446655440000'
    const payload = buildQrPayload(uuid, '01234567')
    expect(payload).toBe(`PSKSE:${uuid}:01234567`)

    expect(parseQrPayload(`  ${payload}  `)).toEqual({
      eventId: uuid.toLowerCase(),
      token: '01234567',
    })
    expect(parseQrPayload('PSKSE:bukan-uuid:01234567')).toBeNull()
    expect(parseQrPayload(`PSKSE:${uuid}:1234`)).toBeNull()
    expect(parseQrPayload('https://example.com')).toBeNull()
  })
})
