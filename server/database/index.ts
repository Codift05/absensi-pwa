import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http'
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js'
import { neon } from '@neondatabase/serverless'
import postgres from 'postgres'
import * as schema from './schema'

export { schema }

/**
 * Satu tipe konkret (driver Neon) dipakai untuk seluruh kode agar pembangun
 * kueri Drizzle tetap type-safe; instans lokal `postgres-js` kompatibel
 * secara runtime dan dipetakan ke tipe yang sama.
 */
type Db = ReturnType<typeof drizzleNeon<typeof schema>>

let _db: Db | null = null

/**
 * Klien database tunggal (singleton per instans serverless).
 *
 * Produksi  : Neon Serverless PostgreSQL lewat driver HTTP di atas **Pooled
 *             Connection** (`-pooler`) - satu round-trip per kueri, tanpa
 *             risiko connection exhaustion saat 63 beswan memindai QR
 *             bersamaan (PRD Bagian 3 poin 2).
 * Lokal/dev : driver `postgres-js`.
 */
export function useDb(): Db {
  if (_db) return _db

  const url = process.env.DATABASE_URL || useRuntimeConfig().databaseUrl
  if (!url) {
    throw createError({
      statusCode: 500,
      statusMessage: 'DATABASE_URL belum dikonfigurasi. Salin .env.example menjadi .env.',
    })
  }

  if (/neon\.tech|neon\.build/i.test(url)) {
    if (!/-pooler\./.test(url)) {
      console.warn(
        '[db] PERINGATAN: DATABASE_URL Neon tidak memakai jalur pooled (-pooler). '
        + 'Koneksi dapat habis saat presensi serentak.',
      )
    }
    _db = drizzleNeon(neon(url), { schema })
  } else {
    _db = drizzlePg(postgres(url, { max: 5, prepare: false }), { schema }) as unknown as Db
  }

  return _db
}
