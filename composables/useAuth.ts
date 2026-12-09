export interface SessionUser {
  id: string
  noReg: string
  fullName: string
  faculty: string | null
  phone: string | null
  role: 'BESWAN' | 'BPH'
  position: string | null
  isSuperAdmin?: boolean
  canManageOrg?: boolean
  studyGroup: 'REGULER' | 'KOAS_PROFESI'
  memberStatus: 'PENGURUS' | 'MAGANG'
}

export function useAuth() {
  const user = useState<SessionUser | null>('auth:user', () => null)
  const ready = useState<boolean>('auth:ready', () => false)

  async function fetchMe() {
    // Di sisi server, useRequestFetch meneruskan cookie HttpOnly milik permintaan
    // asli sehingga sesi tetap terbaca saat server-side rendering.
    const request = import.meta.server ? useRequestFetch() : $fetch
    try {
      user.value = await request<SessionUser>('/api/auth/me')
    } catch {
      user.value = null
    } finally {
      ready.value = true
    }
    return user.value
  }

  async function login(noReg: string, password: string) {
    await $fetch('/api/auth/login', { method: 'POST', body: { noReg, password } })
    await fetchMe()
    return user.value
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    user.value = null
    await navigateTo('/login')
  }

  const isSuperAdmin = computed(() => Boolean(user.value?.isSuperAdmin))
  const isBph = computed(() => Boolean(user.value?.isSuperAdmin || user.value?.canManageOrg))

  return { user, ready, isBph, isSuperAdmin, fetchMe, login, logout }
}
