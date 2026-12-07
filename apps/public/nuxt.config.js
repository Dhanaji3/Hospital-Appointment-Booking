import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  extends: ['../../packages/ui'],
  compatibilityDate: '2026-10-01',
  runtimeConfig: {
    siteUrl: 'http://localhost:3000', sessionSecret: '',
    databaseUrl: process.env.DATABASE_URL || '',
    databaseDataDir: fileURLToPath(new URL('../../.data/postgres', import.meta.url)),
    demoMode: process.env.NUXT_DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production'
  },
  routeRules: {
    '/api/**': { headers: { 'cache-control': 'private, no-store' } },
    '/patient': { redirect: '/patient/' }, '/staff': { redirect: '/staff/' }
  },
  nitro: {
    externals: { inline: ['@asterwell/database', '@asterwell/contracts'] },
    // The development proxy preserves Accept headers (Vite CSS) and upgrades
    // WebSockets; fetch-based route proxies do not preserve those semantics.
    devProxy: {
      '/patient/': { target: 'http://127.0.0.1:3001/patient/', ws: true },
      '/staff/': { target: 'http://127.0.0.1:3002/staff/', ws: true }
    }
  }
})