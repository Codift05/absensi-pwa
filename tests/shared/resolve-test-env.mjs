import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'

const EXPECTED_TEST_HOST = 'ep-blue-hill-biyqx14h'

/**
 * Mengambil URL database test yang aman (terpisah dari production).
 * Di lokal wajib membaca `.env.test` dan mencocokkan endpoint branch `test-suite`.
 * Di CI wajib memakai `TEST_DATABASE_URL` pooled dari branch Neon sementara.
 */
export function resolveSafeTestEnv() {
  const isCi = process.env.CI === 'true'
  let testUrl = ''
  let jwtSecret = process.env.JWT_SECRET || ''

  if (isCi) {
    testUrl = process.env.TEST_DATABASE_URL || ''
    if (!testUrl || !/-pooler\./.test(testUrl)) {
      throw new Error('TEST_DATABASE_URL CI wajib diisi dengan connection string pooled branch test Neon.')
    }
  } else {
    const testEnvPath = path.resolve(process.cwd(), '.env.test')
    if (!fs.existsSync(testEnvPath)) {
      throw new Error('File .env.test tidak ditemukan. Pengujian DB dibatalkan demi keamanan production.')
    }

    const parsedTest = dotenv.parse(fs.readFileSync(testEnvPath, 'utf8'))
    testUrl = parsedTest.TEST_DATABASE_URL || ''
    if (!testUrl.includes(EXPECTED_TEST_HOST)) {
      throw new Error(
        'TEST_DATABASE_URL di .env.test tidak mengarah ke endpoint branch test-suite. Pengujian DB dibatalkan.',
      )
    }
    jwtSecret = parsedTest.JWT_SECRET || jwtSecret
  }

  const prodEnvPath = path.resolve(process.cwd(), '.env')
  if (fs.existsSync(prodEnvPath)) {
    const parsedProd = dotenv.parse(fs.readFileSync(prodEnvPath, 'utf8'))
    if (parsedProd.DATABASE_URL && parsedProd.DATABASE_URL === testUrl) {
      throw new Error('TEST_DATABASE_URL sama dengan DATABASE_URL di .env! Pengujian DB dibatalkan.')
    }
  }

  return {
    testUrl,
    jwtSecret: jwtSecret || 'test-only-jwt-secret-min-32-chars-kse-unsrat',
  }
}
