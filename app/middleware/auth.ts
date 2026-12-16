export default defineNuxtRouteMiddleware((to) => {
  const auth = useAuthStore()

  if (!auth.isLoggedIn) {
    if (to.path.startsWith('/driver')) return navigateTo('/driver/login')
    if (to.path.startsWith('/admin')) return navigateTo('/admin/login')
    return navigateTo('/login')
  }

  if (auth.status === 'suspended' && to.path !== '/account/suspended') {
    return navigateTo('/account/suspended')
  }
})