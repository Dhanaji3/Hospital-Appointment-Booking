export function useHospitalApi() {
  return async function hospitalApi(path, options = {}) {
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
      throw new Error('An application-relative API path is required.')
    }
    const method = (options.method || 'GET').toUpperCase()
    const headers = new Headers(options.headers || {})
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-Requested-With', 'Asterwell')
    return await $fetch(`/api${path}`, {
      ...options, baseURL: '/', method, headers, credentials: 'same-origin', retry: 0,
    })
  }
}