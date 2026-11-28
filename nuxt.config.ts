import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  modules: ['@vite-pwa/nuxt'],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#EAF0EC' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'Absen PSKSE' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg?v=2' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/icon-192.png?v=2' },
        { rel: 'apple-touch-icon', href: '/icon-180.png?v=2' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
        },
      ],
      title: 'Portal Presensi & Keaktifan PSKSE UNSRAT',
    },
  },

  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL || '',
    jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-ganti-di-production',
    public: {
      orgName: 'PSKSE UNSRAT',
      periode: '2025-2026',
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      id: '/',
      name: 'Portal Presensi & Keaktifan PSKSE UNSRAT',
      short_name: 'Absen PSKSE',
      description: 'Sistem Presensi & Monitoring Keaktifan Beswan Paguyuban Sabua Karya Salemba Empat UNSRAT',
      lang: 'id',
      theme_color: '#EAF0EC',
      background_color: '#EAF0EC',
      display: 'standalone',
      display_override: ['fullscreen', 'standalone'],
      orientation: 'portrait',
      start_url: '/',
      scope: '/',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//],
      globPatterns: ['**/*.{js,css,html,png,svg,webp,woff2}'],
      runtimeCaching: [
        {
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
          handler: 'CacheFirst',
          options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
        },
      ],
    },
    client: { installPrompt: true },
    devOptions: { enabled: false, type: 'module' },
  },

  typescript: { strict: true, shim: false },
})
