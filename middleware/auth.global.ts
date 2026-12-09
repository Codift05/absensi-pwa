export default defineNuxtRouteMiddleware(async (to) => {
  const { user, ready, fetchMe } = useAuth()

  if (!ready.value) await fetchMe()

  const isPublic = to.path === '/login'

  if (!user.value && !isPublic) {
    return navigateTo({ path: '/login', query: to.fullPath !== '/' ? { next: to.fullPath } : undefined })
  }
  if (user.value && isPublic) {
    return navigateTo('/')
  }
  if (to.path.startsWith('/bph') && !user.value?.canManageOrg && !user.value?.isSuperAdmin) {
    return navigateTo('/')
  }
})
