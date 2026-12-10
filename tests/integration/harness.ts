import {
  createApp,
  createError,
  createRouter,
  defineEventHandler,
  deleteCookie,
  getCookie,
  getQuery,
  getRouterParam,
  readBody,
  setCookie,
  setHeader,
  toWebHandler,
} from 'h3'
import { resolveSafeTestEnv } from '../shared/resolve-test-env.mjs'

/**
 * Muat koneksi branch test (`TEST_DATABASE_URL`) lewat helper terpusat dan
 * pasang global Nitro/h3 untuk menjalankan handler API di Vitest.
 */
export function initTestEnv(): void {
  const { testUrl, jwtSecret } = resolveSafeTestEnv()
  process.env.DATABASE_URL = testUrl
  process.env.JWT_SECRET = jwtSecret

  Object.assign(globalThis, {
    defineEventHandler,
    readBody,
    getQuery,
    getRouterParam,
    getCookie,
    setCookie,
    deleteCookie,
    createError,
    setHeader,
    defineCachedFunction: <T extends (...args: never[]) => unknown>(fn: T) => fn,
    useRuntimeConfig: () => ({
      databaseUrl: process.env.DATABASE_URL,
      jwtSecret: process.env.JWT_SECRET,
      public: { orgName: 'PSKSE UNSRAT', periode: '2026-2027' },
    }),
  })
}

export async function createApiTestClient() {
  initTestEnv()

  const [
    authLogin,
    authLogout,
    authMe,
    beswanCheckin,
    beswanLeavesPost,
    bphEventsPost,
    bphEventPatch,
    bphLeavePatch,
    bphAttendancePatch,
    bphBonusPost,
    bphExportGet,
    bphMemberAccessPatch,
    bphMemberAttendancePut,
    beswanLeavesGet,
  ] = await Promise.all([
    import('~~/server/api/auth/login.post'),
    import('~~/server/api/auth/logout.post'),
    import('~~/server/api/auth/me.get'),
    import('~~/server/api/beswan/checkin.post'),
    import('~~/server/api/beswan/leaves.post'),
    import('~~/server/api/bph/events/index.post'),
    import('~~/server/api/bph/events/[id].patch'),
    import('~~/server/api/bph/leaves/[id].patch'),
    import('~~/server/api/bph/attendance/[id].patch'),
    import('~~/server/api/bph/bonus.post'),
    import('~~/server/api/bph/export.get'),
    import('~~/server/api/bph/members/[id]/access.patch'),
    import('~~/server/api/bph/members/[id]/attendance.put'),
    import('~~/server/api/beswan/leaves.get'),
  ])

  const router = createRouter()
  router.post('/api/auth/login', authLogin.default)
  router.post('/api/auth/logout', authLogout.default)
  router.get('/api/auth/me', authMe.default)
  router.post('/api/beswan/checkin', beswanCheckin.default)
  router.get('/api/beswan/leaves', beswanLeavesGet.default)
  router.post('/api/beswan/leaves', beswanLeavesPost.default)
  router.post('/api/bph/events', bphEventsPost.default)
  router.patch('/api/bph/events/:id', bphEventPatch.default)
  router.patch('/api/bph/leaves/:id', bphLeavePatch.default)
  router.patch('/api/bph/attendance/:id', bphAttendancePatch.default)
  router.post('/api/bph/bonus', bphBonusPost.default)
  router.get('/api/bph/export', bphExportGet.default)
  router.patch('/api/bph/members/:id/access', bphMemberAccessPatch.default)
  router.put('/api/bph/members/:id/attendance', bphMemberAttendancePut.default)

  const app = createApp()
  app.use(router)
  const webHandler = toWebHandler(app)

  function createSessionClient() {
    let cookieHeader = ''

    async function call(method: string, urlPath: string, body?: unknown) {
      const headers = new Headers()
      if (cookieHeader) headers.set('cookie', cookieHeader)
      let payload: string | undefined
      if (body !== undefined) {
        headers.set('content-type', 'application/json')
        payload = JSON.stringify(body)
      }

      const res = await webHandler(new Request(`http://localhost${urlPath}`, {
        method,
        headers,
        body: payload,
      }))

      const setCookieHeader = res.headers.get('set-cookie')
      if (setCookieHeader) {
        if (setCookieHeader.includes('psk_session=;')) {
          cookieHeader = ''
        } else {
          const m = /psk_session=([^;]+)/.exec(setCookieHeader)
          if (m) cookieHeader = `psk_session=${m[1]}`
        }
      }

      return res
    }

    async function json<T = Record<string, unknown>>(method: string, urlPath: string, body?: unknown) {
      const res = await call(method, urlPath, body)
      const text = await res.text()
      const data = text ? JSON.parse(text) : null
      return { status: res.status, data: data as T, headers: res.headers }
    }

    return { call, json, getCookie: () => cookieHeader }
  }

  return { createSessionClient }
}
