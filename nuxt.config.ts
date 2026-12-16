export default defineNuxtConfig({
  routeRules: {
    '/': { redirect: '/login' },
    // Old addresses still work
    '/auth/user-register': { redirect: { to: '/register', statusCode: 301 } },
    '/auth/user-login': { redirect: { to: '/login', statusCode: 301 } },
    '/auth/driver-register': { redirect: { to: '/driver/register', statusCode: 301 } },
    '/auth/driver-login': { redirect: { to: '/driver/login', statusCode: 301 } },
    '/auth/admin-login': { redirect: { to: '/admin/login', statusCode: 301 } }
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@pinia/nuxt'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap' }
      ]
    }
  },
  runtimeConfig: {
    public: {
      useMock: true,         // set to false when the real API is ready
      showDevTools: true,    // the yellow "Testing tools" boxes; set to false for the final release
      apiBase: 'http://localhost:4000/api/v1'
    }
  }
})