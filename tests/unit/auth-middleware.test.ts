import { beforeEach, describe, expect, it, vi } from 'vitest'

type RouteArg = { path: string; fullPath: string }

describe('middleware/auth.global.ts', () => {
  const navigateToMock = vi.fn((target: unknown) => ({ redirectedTo: target }))
  const fetchMeMock = vi.fn()
  let userRef: { value: { role: 'BESWAN' | 'BPH'; canManageOrg?: boolean; isSuperAdmin?: boolean } | null }
  let readyRef: { value: boolean }
  let handler: (to: RouteArg) => Promise<unknown>

  beforeEach(async () => {
    vi.resetModules()
    navigateToMock.mockClear()
    fetchMeMock.mockReset()
    userRef = { value: null }
    readyRef = { value: false }

    Object.assign(globalThis, {
      defineNuxtRouteMiddleware: (fn: (to: RouteArg) => Promise<unknown>) => fn,
      navigateTo: navigateToMock,
      useAuth: () => ({
        user: userRef,
        ready: readyRef,
        fetchMe: fetchMeMock,
      }),
    })

    const mod = await import('~/middleware/auth.global')
    handler = mod.default as unknown as (to: RouteArg) => Promise<unknown>
  })

  it('memanggil fetchMe sekali saat ready masih false', async () => {
    fetchMeMock.mockImplementation(async () => {
      readyRef.value = true
      userRef.value = { role: 'BESWAN' }
    })

    const res = await handler({ path: '/', fullPath: '/' })
    expect(fetchMeMock).toHaveBeenCalledTimes(1)
    expect(res).toBeUndefined()
  })

  it('mengalihkan user belum login ke /login beserta query ?next jika bukan root', async () => {
    readyRef.value = true
    userRef.value = null

    await handler({ path: '/scan', fullPath: '/scan?tab=pin' })
    expect(navigateToMock).toHaveBeenCalledWith({
      path: '/login',
      query: { next: '/scan?tab=pin' },
    })

    navigateToMock.mockClear()
    await handler({ path: '/', fullPath: '/' })
    expect(navigateToMock).toHaveBeenCalledWith({ path: '/login', query: undefined })
  })

  it('mengizinkan akses ke /login saat belum login, dan redirect ke / jika sudah login', async () => {
    readyRef.value = true
    userRef.value = null
    expect(await handler({ path: '/login', fullPath: '/login' })).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()

    userRef.value = { role: 'BESWAN' }
    await handler({ path: '/login', fullPath: '/login' })
    expect(navigateToMock).toHaveBeenCalledWith('/')
  })

  it('melarang user tanpa izin Kelola Paguyuban mengakses /bph/* tetapi mengizinkan pengurus berizin & Super Admin', async () => {
    readyRef.value = true
    userRef.value = { role: 'BESWAN', canManageOrg: false }
    await handler({ path: '/bph/agenda', fullPath: '/bph/agenda' })
    expect(navigateToMock).toHaveBeenCalledWith('/')

    // Role BPH tanpa izin canManageOrg (mis. Bendahara) juga dialihkan ke /
    navigateToMock.mockClear()
    userRef.value = { role: 'BPH', canManageOrg: false, isSuperAdmin: false }
    await handler({ path: '/bph/agenda', fullPath: '/bph/agenda' })
    expect(navigateToMock).toHaveBeenCalledWith('/')

    navigateToMock.mockClear()
    userRef.value = { role: 'BPH', canManageOrg: true }
    expect(await handler({ path: '/bph/agenda', fullPath: '/bph/agenda' })).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()

    navigateToMock.mockClear()
    userRef.value = { role: 'BPH', isSuperAdmin: true }
    expect(await handler({ path: '/bph/agenda', fullPath: '/bph/agenda' })).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()
  })
})
