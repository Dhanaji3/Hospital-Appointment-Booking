import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  css: [
    fileURLToPath(new URL('./app/assets/main.css', import.meta.url)),
    fileURLToPath(new URL('./app/assets/modern.css', import.meta.url))
  ],
  devtools: { enabled: false },
  runtimeConfig: {
    apiInternalUrl: 'http://localhost:3000',
    public: { demoMode: process.env.NUXT_DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production' }
  },
  app: { head: {
    htmlAttrs: { lang: 'en' }, title: 'Asterwell — Care that feels like care',
    meta: [
      { name: 'description', content: 'Compassionate hospital care, trusted specialists, and simple appointment booking at Asterwell.' },
      { name: 'theme-color', content: '#164e45' }
    ]
  } },
  routeRules: { '/**': { headers: {
    'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()'
  } } }
})