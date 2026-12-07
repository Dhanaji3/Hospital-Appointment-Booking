export default defineNuxtConfig({
  extends: ['../../packages/ui'], compatibilityDate: '2026-10-01',
  app: { baseURL: '/patient/' },
  routeRules: { '/**': { headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' } } }
})