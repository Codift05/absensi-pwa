import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { useAuth } from '~/composables/useAuth'
import { useToast } from '~/composables/useToast'

describe('composables useAuth & useToast', () => {
  const stateStore = new Map<string, ReturnType<typeof ref>>()
  const fetchMock = vi.fn()
  const navigateToMock = vi.fn()

  beforeEach(() => {
    stateStore.clear()
    fetchMock.mockReset()
    navigateToMock.mockReset()

    Object.assign(globalThis, {
      computed,
      $fetch: fetchMock,
      navigateTo: navigateToMock,
      useState: <T>(key: string, init: () => T) => {
        if (!stateStore.has(key)) stateStore.set(key, ref(init()) as ReturnType<typeof ref>)
        return stateStore.get(key)!
      },
    })
  })

  it('useAuth: fetchMe mengisi user + ready dan menangani error dengan null', async () => {
    fetchMock.mockResolvedValueOnce({ id: 'u1', noReg: '001', fullName: 'Budi', role: 'BPH', canManageOrg: true, isSuperAdmin: false })
    const auth = useAuth()

    const me = await auth.fetchMe()
    expect(me?.fullName).toBe('Budi')
    expect(auth.ready.value).toBe(true)
    expect(auth.isBph.value).toBe(true)
    expect(auth.isSuperAdmin.value).toBe(false)

    fetchMock.mockRejectedValueOnce(new Error('401'))
    const fail = await auth.fetchMe()
    expect(fail).toBeNull()
    expect(auth.user.value).toBeNull()
    expect(auth.isBph.value).toBe(false)
  })

  it('useAuth: login memanggil POST /api/auth/login lalu fetchMe, logout membersihkan user', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ id: 'u2', noReg: '002', fullName: 'Ani', role: 'BESWAN' })
      .mockResolvedValueOnce({ ok: true })

    const auth = useAuth()
    await auth.login('002', 'secret')
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/auth/login', {
      method: 'POST',
      body: { noReg: '002', password: 'secret' },
    })
    expect(auth.user.value?.noReg).toBe('002')

    await auth.logout()
    expect(auth.user.value).toBeNull()
    expect(navigateToMock).toHaveBeenCalledWith('/login')
  })

  it('useToast: menambah pesan success/error/info dan menghapus lewat dismiss', () => {
    const toast = useToast()
    toast.success('Presensi tercatat')
    toast.error('PIN salah')
    toast.info('Info')

    expect(toast.items.value).toHaveLength(3)
    expect(toast.items.value.map(i => i.tone)).toEqual(['success', 'error', 'info'])

    const firstId = toast.items.value[0]!.id
    toast.dismiss(firstId)
    expect(toast.items.value).toHaveLength(2)
    expect(toast.items.value.some(i => i.id === firstId)).toBe(false)
  })
})
