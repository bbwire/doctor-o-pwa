// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@vite-pwa/nuxt'
  ],

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Dr. O Medical Services',
      short_name: 'Dr. O',
      description: 'Connect with healthcare professionals through secure text, audio, and video consultations.',
      theme_color: '#0f172a',
      /** Match launcher icon (white mark on black) for install splash */
      background_color: '#000000',
      display: 'standalone',
      scope: '/',
      start_url: '/',
      icons: [
        { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
      ]
    },
    client: {
      installPrompt: 'pwa-install-dismissed'
    },
    workbox: {
      importScripts: ['/push-handlers.js']
    },
    devOptions: {
      enabled: false
    }
  },

  ssr: false,

  nitro: {
    preset: 'static',
    prerender: {
      crawlLinks: false,
      routes: ['/']
    }
  },

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  runtimeConfig: {
    public: {
      /**
       * Optional override when static files are not under the same path as apiBase without /api/v1.
       * Example: https://cdn.example.com or https://api.example.com/subdir
       */
      apiFilesBase: process.env.NUXT_PUBLIC_API_FILES_BASE || '',
      // apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://127.0.0.1:8000/api/v1'
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'https://api.dro.ug/api/v1',
      /** Jitsi domain for video/audio calls. Use JaaS domain for proper moderator authentication. */
      jitsiDomain: process.env.NUXT_PUBLIC_JITSI_DOMAIN || 'your-org.jaas.8x8.vc'
    }
  }
})
