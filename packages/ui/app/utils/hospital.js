export function apiError(error, fallback = 'Something went wrong. Please try again.') {
  const message = error?.data?.statusMessage || error?.data?.message
  return typeof message === 'string' ? message : fallback
}

export function isUnauthorized(error) {
  return Number(error?.statusCode || error?.status || error?.response?.status) === 401
}

export function formatDate(value, options = {}) {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Time unavailable'
  return new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric', ...options }).format(new Date(value))
}

export function formatTime(value) {
  return formatDate(value, { hour: '2-digit', minute: '2-digit', month: undefined, day: undefined, year: undefined, hour12: true })
}

export function safePortalRedirect(value, fallback = '/patient/') {
  if (typeof value !== 'string' || !value.startsWith('/') || value.includes('\\') || /[\u0000-\u0020]/.test(value)) return fallback
  try {
    const url = new URL(value, 'https://asterwell.invalid')
    if (url.origin !== 'https://asterwell.invalid' || !/^\/(patient|staff)(\/|$)/.test(url.pathname)) return fallback
    const path = /^\/(patient|staff)$/.test(url.pathname) ? `${url.pathname}/` : url.pathname
    return `${path}${url.search}`
  } catch { return fallback }
}