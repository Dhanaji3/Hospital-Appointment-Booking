import { z } from 'zod'

const id = z.uuid()
const email = z.email().max(254).transform(value => value.toLowerCase())
const password = z.string().min(12, 'Use at least 12 characters.').max(128)
export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email, password }).strict()
export const loginSchema = z.object({ email, password: z.string().min(1).max(128) }).strict()
export const directorySchema = z.object({ q: z.string().trim().max(120).optional(), department: id.optional() }).strict()
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}, 'Use a valid calendar date.')
export const scheduleSchema = z.object({ date: dateSchema, doctorId: id.optional() }).strict()
export const bookSchema = z.object({ slotId: id }).strict()
export const slotSchema = z.object({ doctorId: id, startsAt: z.iso.datetime(), endsAt: z.iso.datetime() }).strict().refine(value => {
  const duration = Date.parse(value.endsAt) - Date.parse(value.startsAt)
  return duration >= 15 * 60_000 && duration <= 4 * 60 * 60_000
}, 'Slots must last between 15 minutes and four hours.')
export const idSchema = id

export class ServiceError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.name = 'ServiceError'
    this.statusCode = statusCode
  }
}

export function parseInput(schema, input) {
  const result = schema.safeParse(input)
  if (!result.success) throw new ServiceError(400, result.error.issues[0]?.message || 'Invalid request.')
  return result.data
}