import { readHospitalBody } from '../utils/body.js'
import { ServiceError, parseInput, scheduleSchema } from '@asterwell/contracts'
import { checkMutation, rateLimitKey } from '@asterwell/database/security'

const cookieName = process.env.NODE_ENV === 'production' ? '__Host-asterwell-session' : 'asterwell-session'
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' })

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  const services = event.context.hospital
  const config = useRuntimeConfig(event)
  const method = event.method
  const path = getRequestURL(event).pathname.replace(/^\/api\//, '')
  const query = getQuery(event)
  try {
    if (!services) throw new ServiceError(503, 'The service is starting. Please try again.')
    if (!checkMutation({ method, origin: getHeader(event, 'origin'), siteUrl: config.siteUrl, requestedWith: getHeader(event, 'x-requested-with'), contentType: getHeader(event, 'content-type') })) {
      throw new ServiceError(403, 'This request could not be verified. Reload the page and try again.')
    }
    let body
    if (['POST', 'PUT', 'PATCH'].includes(method)) {
      body = await readHospitalBody(event)
    }
    const token = getCookie(event, cookieName)
    if (method === 'GET' && path === 'health') return { ok: true }
    if (method === 'GET' && path === 'departments') return { departments: await services.listDepartments() }
    if (method === 'GET' && path === 'doctors') return { doctors: await services.listDoctors(query) }
    const doctorSlots = /^doctors\/([^/]+)\/slots$/.exec(path)
    if (method === 'GET' && doctorSlots) return { slots: await services.listSlots(doctorSlots[1], query.date || new Date().toISOString().slice(0, 10)) }
    if (method === 'POST' && ['auth/login', 'auth/register'].includes(path)) {
      // Hash identifiers and use durable database counters shared across instances.
      // The socket address is deliberate: forwarded IPs are not trusted blindly.
      const address = event.node.req.socket?.remoteAddress || 'unknown'
      const key = value => rateLimitKey(config.sessionSecret || 'local-development-only', value)
      await services.consumeAuthLimit(key(`ip:${address}`), 100)
      await services.consumeAuthLimit(key(`account:${String(body.email || '').toLowerCase().slice(0, 254)}`), 20)
      const result = await services[path === 'auth/login' ? 'login' : 'register'](body)
      // Revoke an existing browser session when switching accounts.
      await services.logout(token)
      setCookie(event, cookieName, result.token, { ...cookieOptions(), maxAge: 86400, expires: new Date(result.expiresAt) })
      if (path === 'auth/register') setResponseStatus(event, 201)
      return { user: result.user }
    }
    if (method === 'POST' && path === 'auth/logout') {
      await services.logout(token)
      deleteCookie(event, cookieName, cookieOptions())
      return { ok: true }
    }
    const user = await services.getSession(token)
    if (!user) throw new ServiceError(401, 'Please sign in to continue.')
    if (method === 'GET' && path === 'auth/me') return { user }
    if (method === 'GET' && path === 'appointments') return { appointments: await services.listAppointments(user) }
    if (method === 'POST' && path === 'appointments') {
      const appointment = await services.bookAppointment(user, body)
      setResponseStatus(event, 201)
      return { appointment }
    }
    const cancellation = /^appointments\/([^/]+)\/cancel$/.exec(path)
    if (method === 'POST' && cancellation) return { appointment: await services.cancelAppointment(user, cancellation[1]) }
    if (method === 'GET' && path === 'staff/schedule') {
      const filter = parseInput(scheduleSchema, { date: query.date || new Date().toISOString().slice(0, 10), ...(query.doctorId ? { doctorId: query.doctorId } : {}) })
      return { slots: await services.staffSchedule(user, filter.date, filter.doctorId) }
    }
    if (method === 'POST' && path === 'staff/slots') {
      const slot = await services.createSlot(user, body)
      setResponseStatus(event, 201)
      return { slot }
    }
    const removal = /^staff\/slots\/([^/]+)$/.exec(path)
    if (method === 'DELETE' && removal) { await services.deleteSlot(user, removal[1]); return { ok: true } }
    throw new ServiceError(404, 'API endpoint not found.')
  } catch (error) {
    if (error instanceof ServiceError) {
      if (error.statusCode === 429) setHeader(event, 'Retry-After', '900')
      throw createError({ statusCode: error.statusCode, statusMessage: error.message, data: { message: error.message } })
    }
    if (error.statusCode === 413) throw createError({ statusCode: 413, statusMessage: 'Request is too large.' })
    // Do not put SQL errors, bodies, session tokens or personal data into logs.
    throw createError({ statusCode: 500, statusMessage: 'The service could not complete this request. Please try again.' })
  }
})