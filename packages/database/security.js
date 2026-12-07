import { randomBytes, scrypt as derive, timingSafeEqual, createHash, createHmac } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(derive)
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await scrypt(password, salt, 64)
  return `scrypt$${salt}$${hash.toString('hex')}`
}
export async function verifyPassword(password, encoded) {
  if (typeof encoded !== 'string' || encoded.split('$').length !== 3) return false
  const [algorithm, salt, digest] = (encoded || '').split('$')
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt || '') || !/^[a-f0-9]{128}$/.test(digest || '')) return false
  const actual = await scrypt(password, salt, 64)
  return timingSafeEqual(actual, Buffer.from(digest, 'hex'))
}
export const generateSessionToken = () => randomBytes(32).toString('hex')
export const hashToken = token => createHash('sha256').update(token).digest('hex')
export const rateLimitKey = (secret, value) => createHmac('sha256', secret).update(value).digest('hex')

export function checkMutation({ origin, siteUrl, requestedWith, contentType, method }) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return true
  let trusted
  try { trusted = new URL(siteUrl).origin } catch { return false }
  return origin === trusted && requestedWith === 'Asterwell' &&
    (method === 'DELETE' || contentType?.split(';')[0].trim().toLowerCase() === 'application/json')
}

export function validateRuntime({ production, databaseUrl, sessionSecret, demoMode, siteUrl }) {
  if (!production) return
  if (!databaseUrl) throw new Error('Production requires DATABASE_URL.')
  if (demoMode === true || demoMode === 'true') throw new Error('Demo mode must be disabled in production.')
  if (typeof sessionSecret !== 'string' || sessionSecret.length < 43 || /replace|example|change.?me/i.test(sessionSecret)) {
    throw new Error('Production requires a strong NUXT_SESSION_SECRET (at least 32 random bytes, base64 encoded).')
  }
  let url
  try { url = new URL(siteUrl) } catch { throw new Error('Production requires an HTTPS NUXT_SITE_URL.') }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) throw new Error('Production requires an HTTPS NUXT_SITE_URL.')
}