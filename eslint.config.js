import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

const readonly = names => Object.fromEntries(names.map(name => [name, 'readonly']))

// Nuxt/Vue compiler macros and auto-imports, including the shared UI layer.
// Keep application globals scoped here; ordinary scripts/tests must import theirs.
const nuxtGlobals = readonly([
  '$fetch', 'defineNuxtConfig', 'defineAppConfig', 'defineNuxtPlugin',
  'defineNuxtRouteMiddleware', 'definePageMeta', 'defineRouteRules',
  'defineProps', 'defineEmits', 'defineExpose', 'defineOptions', 'defineSlots',
  'defineModel', 'withDefaults', 'ref', 'shallowRef', 'reactive', 'shallowReactive',
  'readonly', 'shallowReadonly', 'computed', 'watch', 'watchEffect',
  'watchPostEffect', 'watchSyncEffect', 'nextTick', 'unref', 'toRef', 'toRefs',
  'toValue', 'isRef', 'isReactive', 'isReadonly', 'isProxy', 'toRaw', 'markRaw',
  'triggerRef', 'customRef', 'effectScope', 'getCurrentScope', 'onScopeDispose',
  'getCurrentInstance', 'provide', 'inject', 'h', 'resolveComponent',
  'useAttrs', 'useSlots', 'useId', 'useTemplateRef', 'onWatcherCleanup',
  'onMounted', 'onBeforeMount', 'onUpdated', 'onBeforeUpdate', 'onUnmounted',
  'onBeforeUnmount', 'onActivated', 'onDeactivated', 'onErrorCaptured',
  'onServerPrefetch', 'onRenderTracked', 'onRenderTriggered',
  'useNuxtApp', 'useRuntimeConfig', 'useAppConfig', 'useState', 'useRoute',
  'useRouter', 'useHead', 'useHeadSafe', 'useSeoMeta', 'useServerSeoMeta',
  'useAsyncData', 'useLazyAsyncData', 'useFetch', 'useLazyFetch', 'useNuxtData',
  'refreshNuxtData', 'clearNuxtData', 'clearNuxtState', 'callOnce',
  'useCookie', 'useRequestEvent', 'useRequestHeaders', 'useRequestURL',
  'useRequestFetch', 'useResponseHeader', 'useError', 'showError', 'clearError',
  'navigateTo', 'abortNavigation', 'setPageLayout', 'setResponseStatus',
  'defineEventHandler', 'defineLazyEventHandler', 'eventHandler',
  'defineNitroPlugin', 'defineNitroErrorHandler', 'defineTask',
  'defineCachedEventHandler', 'defineCachedFunction', 'cachedEventHandler',
  'cachedFunction', 'useNitroApp', 'useStorage', 'useDatabase',
  'readBody', 'readRawBody', 'readValidatedBody', 'getQuery', 'getValidatedQuery',
  'getRouterParam', 'getRouterParams', 'getValidatedRouterParams',
  'getRequestURL', 'getRequestHeader', 'getRequestHeaders', 'getHeader',
  'getHeaders', 'getMethod', 'isMethod', 'assertMethod',
  'setHeader', 'setHeaders', 'appendHeader', 'setResponseHeader',
  'setResponseHeaders', 'getResponseHeader', 'getResponseHeaders',
  'removeResponseHeader', 'getCookie', 'getCookies', 'setCookie', 'deleteCookie',
  'createError', 'sendError', 'sendRedirect', 'sendNoContent', 'sendStream',
  'proxyRequest', 'sendProxy', 'fetchWithEvent',
  'useAuth', 'useHospitalApi', 'usePortalSession', 'apiError', 'isUnauthorized',
  'formatDate', 'formatTime', 'safePortalRedirect',
])

export default [
  {
    ignores: [
      '**/node_modules/**', '**/.nuxt/**', '**/.output/**', '**/.data/**',
      '**/test-results/**', '**/playwright-report/**', '**/coverage/**',
      '**/.pnpm-store/**',
    ],
  },
  js.configs.recommended,
  // Essential enforces Vue correctness without reformatting dense templates.
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.{js,mjs,cjs,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      'no-unused-vars': ['error', {
        argsIgnorePattern: '^_', varsIgnorePattern: '^_',
        caughtErrors: 'all', caughtErrorsIgnorePattern: '^_',
      }],
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  {
    files: ['apps/**/*.{js,mjs,vue}', 'packages/ui/**/*.{js,mjs,vue}'],
    languageOptions: { globals: nuxtGlobals },
  },
  {
    files: ['**/*.vue'],
    rules: { 'vue/multi-word-component-names': 'off' },
  },
  {
    // This redirect validator intentionally rejects control characters in URLs.
    // Keep the regex-safety rule enabled everywhere else.
    files: ['packages/ui/app/utils/hospital.js'],
    rules: { 'no-control-regex': 'off' },
  },
]