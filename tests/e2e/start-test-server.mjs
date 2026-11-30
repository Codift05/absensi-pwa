import { resolveSafeTestEnv } from '../shared/resolve-test-env.mjs'

const { testUrl, jwtSecret } = resolveSafeTestEnv()

process.env.DATABASE_URL = testUrl
process.env.NUXT_DATABASE_URL = testUrl
process.env.JWT_SECRET = jwtSecret
process.env.NUXT_JWT_SECRET = jwtSecret
process.env.PORT = '3100'
process.env.HOST = '127.0.0.1'

await import('../../.output/server/index.mjs')
