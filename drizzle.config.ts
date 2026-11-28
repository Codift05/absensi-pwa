import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

/**
 * Migrasi skema memakai koneksi LANGSUNG (tanpa `-pooler`), bukan yang pooled.
 *
 * Alasannya: PgBouncer di jalur pooled berjalan dalam mode transaksi dan tidak
 * mendukung perintah tingkat sesi yang dipakai drizzle-kit saat mengubah skema.
 * Neon menyediakan keduanya: DATABASE_URL (pooled, dipakai aplikasi di runtime
 * serverless) dan DATABASE_URL_UNPOOLED (langsung, untuk migrasi dan pg_dump).
 *
 * Postgres lokal tidak punya varian unpooled, jadi di sana cukup DATABASE_URL.
 */
const migrationUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL

if (!migrationUrl) {
  throw new Error('DATABASE_URL belum diisi. Jalankan `neon env pull` atau salin .env.example.')
}

export default defineConfig({
  schema: './server/database/schema.ts',
  out: './server/database/migrations',
  dialect: 'postgresql',
  dbCredentials: { url: migrationUrl },
  verbose: true,
  strict: true,
})
