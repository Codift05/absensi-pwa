import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/* ===========================================================================
   DYNAMIC QR - TOTP 20 detik (PRD Bagian 2 & 3 poin 4)
   Token dihitung mandiri di browser panitia (zero-query) dan diverifikasi
   secara kriptografis di server saat pemindaian.
   =========================================================================== */

export const TOTP_PERIOD = 20 // detik
export const TOTP_DIGITS = 8

/** Jendela toleransi: menerima token periode sebelum & sesudah (jitter jam). */
export const TOTP_WINDOW = 1

/** Hitung kode TOTP (HMAC-SHA1, RFC 6238) untuk sebuah counter. */
function hotp(secretHex: string, counter: number, digits = TOTP_DIGITS): string {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const hmac = createHmac('sha1', Buffer.from(secretHex, 'hex')).update(buf).digest()
  const offset = hmac[hmac.length - 1]! & 0x0f
  const code
    = ((hmac[offset]! & 0x7f) << 24)
    | ((hmac[offset + 1]! & 0xff) << 16)
    | ((hmac[offset + 2]! & 0xff) << 8)
    | (hmac[offset + 3]! & 0xff)
  return String(code % 10 ** digits).padStart(digits, '0')
}

export function totpCounter(atMs: number = Date.now()): number {
  return Math.floor(atMs / 1000 / TOTP_PERIOD)
}

export function generateTotp(secretHex: string, atMs: number = Date.now()): string {
  return hotp(secretHex, totpCounter(atMs))
}

/** Verifikasi token dengan toleransi ±1 periode, aman dari timing attack. */
export function verifyTotp(secretHex: string, token: string, atMs: number = Date.now()): boolean {
  if (!/^\d{8}$/.test(token)) return false
  const base = totpCounter(atMs)
  for (let w = -TOTP_WINDOW; w <= TOTP_WINDOW; w++) {
    if (safeEqual(hotp(secretHex, base + w), token)) return true
  }
  return false
}

/** Sisa detik sebelum token berganti. */
export function totpRemaining(atMs: number = Date.now()): number {
  return TOTP_PERIOD - Math.floor((atMs / 1000) % TOTP_PERIOD)
}

export function generateSecret(): string {
  return randomBytes(20).toString('hex')
}

/** PIN Sesi 6 digit. */
export function generateSessionPin(): string {
  return String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, '0')
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

/** Payload yang ditanam di dalam gambar QR layar proyektor. */
export function buildQrPayload(eventId: string, token: string): string {
  return `PSKSE:${eventId}:${token}`
}

export function parseQrPayload(raw: string): { eventId: string; token: string } | null {
  const m = /^PSKSE:([0-9a-f-]{36}):(\d{8})$/i.exec(raw.trim())
  if (!m) return null
  return { eventId: m[1]!.toLowerCase(), token: m[2]! }
}
