export function useAuth() {
  const user = useState('asterwell:auth:user', () => null)
  const loaded = useState('asterwell:auth:loaded', () => false)
  const api = useHospitalApi()

  async function load() {
    if (import.meta.server) return null
    try {
      const result = await api('/auth/me')
      user.value = result.user
      return result.user
    } catch (error) {
      user.value = null
      if (!isUnauthorized(error)) throw error
      return null
    } finally {
      loaded.value = true
    }
  }

  async function login(credentials) {
    if (import.meta.server) throw new Error('Sign in is available in the browser only.')
    const result = await api('/auth/login', { method: 'POST', body: { email: credentials.email, password: credentials.password } })
    user.value = result.user
    loaded.value = true
    return result.user
  }

  async function register(payload) {
    if (import.meta.server) throw new Error('Registration is available in the browser only.')
    const result = await api('/auth/register', { method: 'POST', body: { name: payload.name, email: payload.email, password: payload.password } })
    user.value = result.user
    loaded.value = true
    return result.user
  }

  async function logout() {
    if (import.meta.server) return
    await api('/auth/logout', { method: 'POST', body: {} })
    user.value = null
    loaded.value = true
  }

  return { user, loaded, load, login, register, logout }
}