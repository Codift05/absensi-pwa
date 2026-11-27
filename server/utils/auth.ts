import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { SignJWT, jwtVerify } from 'jose'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { useDb, schema } from '../database'

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, k: number) => Promise<Buffer>

export const SESSION_COOKIE = 'psk_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30 hari

/* --------------------------------------------------------------------------
   Kata sandi - scrypt (tanpa dependensi native, aman di runtime serverless)
   -------------------------------------------------------------------------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, 64)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltHex, keyHex] = stored.split('$')
  if (algo !== 'scrypt' || !saltHex || !keyHex) return false
  const key = await scrypt(password, Buffer.from(saltHex, 'hex'), 64)
  const expected = Buffer.from(keyHex, 'hex')
  if (key.length !== expected.length) return false
  return timingSafeEqual(key, expected)
}

/* --------------------------------------------------------------------------
   JWT di dalam HttpOnly Cookie
   -------------------------------------------------------------------------- */

export interface SessionPayload {
  sub: string
  noReg: string
  name: string
  role: 'BESWAN' | 'BPH'
}

function secretKey(): Uint8Array {
  const s = process.env.JWT_SECRET || useRuntimeConfig().jwtSecret
  return new TextEncoder().encode(s)
}

export async function issueSession(event: H3Event, payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ noReg: payload.noReg, name: payload.name, role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setIssuer('psk-unsrat')
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey())

  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

export function clearAuthSession(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

export async function readSession(event: H3Event): Promise<SessionPayload | null> {
  const token = getCookie(event, SESSION_COOKIE)
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secretKey(), { issuer: 'psk-unsrat' })
    if (!payload.sub) return null
    return {
      sub: String(payload.sub),
      noReg: String(payload.noReg),
      name: String(payload.name),
      role: payload.role === 'BPH' ? 'BPH' : 'BESWAN',
    }
  } catch {
    return null
  }
}

/* --------------------------------------------------------------------------
   Guard
   -------------------------------------------------------------------------- */

export async function requireUser(event: H3Event): Promise<SessionPayload> {
  const cached = event.context.session as SessionPayload | undefined
  if (cached) return cached
  const s = await readSession(event)
  if (!s) throw createError({ statusCode: 401, statusMessage: 'Sesi berakhir. Silakan masuk kembali.' })
  event.context.session = s
  return s
}

export async function requireBph(event: H3Event): Promise<SessionPayload> {
  const s = await requireUser(event)
  if (s.role !== 'BPH') {
    throw createError({ statusCode: 403, statusMessage: 'Akses khusus Badan Pengurus Harian.' })
  }
  return s
}

/** Ambil baris user lengkap dan pastikan masih aktif. */
export async function currentUserRow(event: H3Event) {
  const s = await requireUser(event)
  const db = useDb()
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, s.sub)).limit(1)
  if (!row || !row.isActive) {
    clearAuthSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Akun tidak aktif.' })
  }
  return row
}
