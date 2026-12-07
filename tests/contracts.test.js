import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { describe, it } from 'node:test'
import {
  ServiceError, parseInput, registerSchema, loginSchema, directorySchema,
  dateSchema, scheduleSchema, bookSchema, slotSchema, idSchema,
} from '../packages/contracts/index.js'

const registration = { name: '  Test Patient  ', email: 'PATIENT@EXAMPLE.TEST', password: 'TestPassword!2026' }
const doctorId = randomUUID()
const slot = { doctorId, startsAt: '2027-01-01T10:00:00Z', endsAt: '2027-01-01T10:30:00Z' }
const invalid = (schema, input) => assert.throws(() => parseInput(schema, input), error => {
  assert.ok(error instanceof ServiceError)
  assert.equal(error.statusCode, 400)
  assert.ok(error.message)
  return true
})

describe('request contracts', () => {
  it('normalizes names and email without changing passwords', () => {
    assert.deepEqual(parseInput(registerSchema, registration), {
      name: 'Test Patient', email: 'patient@example.test', password: registration.password,
    })
    assert.deepEqual(parseInput(loginSchema, { email: registration.email, password: ' ' }), {
      email: 'patient@example.test', password: ' ',
    })
  })

  it('rejects role escalation and client-supplied identity on registration', () => {
    for (const role of ['admin', 'receptionist', 'clinician', 'patient']) {
      invalid(registerSchema, { ...registration, role })
    }
    for (const field of ['id', 'userId', 'doctorId', 'password_hash', 'isAdmin']) {
      invalid(registerSchema, { ...registration, [field]: randomUUID() })
    }
    invalid(loginSchema, { email: registration.email, password: registration.password, role: 'admin' })
  })

  it('enforces registration field types and length boundaries', () => {
    for (const name of ['', ' ', 'a', 'x'.repeat(101), null]) invalid(registerSchema, { ...registration, name })
    for (const password of ['', 'x'.repeat(11), 'x'.repeat(129), null, 123456789012]) {
      invalid(registerSchema, { ...registration, password })
    }
    for (const password of ['x'.repeat(12), 'x'.repeat(128)]) {
      assert.equal(parseInput(registerSchema, { ...registration, password }).password, password)
    }
    for (const email of ['not-email', 'a@', '', null, `${'x'.repeat(250)}@example.test`]) {
      invalid(registerSchema, { ...registration, email })
    }
    for (const password of ['', 'x'.repeat(129), null]) invalid(loginSchema, { email: registration.email, password })
    for (const input of [undefined, null, [], {}, 'not an object']) invalid(registerSchema, input)
  })

  it('validates calendar dates, including leap years, rather than normalizing invalid days', () => {
    for (const date of ['2024-02-29', '2026-10-29', '2000-02-29']) assert.equal(parseInput(dateSchema, date), date)
    for (const date of ['2025-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-01',
      '2026-01-00', '2026-1-01', '2026-01-01T00:00:00Z', '', null]) invalid(dateSchema, date)
  })

  it('validates UUIDs and rejects additional directory and schedule fields', () => {
    assert.equal(parseInput(idSchema, doctorId), doctorId)
    assert.deepEqual(parseInput(directorySchema, { q: '  heart  ', department: doctorId }), { q: 'heart', department: doctorId })
    assert.deepEqual(parseInput(directorySchema, {}), {})
    assert.deepEqual(parseInput(scheduleSchema, { date: '2026-10-29', doctorId }), { date: '2026-10-29', doctorId })
    invalid(idSchema, '1 OR 1=1')
    invalid(directorySchema, { department: 'not-a-uuid' })
    invalid(directorySchema, { q: 'x'.repeat(121) })
    invalid(directorySchema, { role: 'admin' })
    invalid(scheduleSchema, { date: '2026-02-30' })
    invalid(scheduleSchema, { date: '2026-10-29', patientId: randomUUID() })
  })

  it('accepts only a slot ID for booking; identity and status cannot be supplied', () => {
    const slotId = randomUUID()
    assert.deepEqual(parseInput(bookSchema, { slotId }), { slotId })
    for (const field of ['patientId', 'userId', 'doctorId', 'role', 'status']) {
      invalid(bookSchema, { slotId, [field]: field === 'role' ? 'admin' : randomUUID() })
    }
    invalid(bookSchema, { slotId: 'invalid' })
    invalid(bookSchema, {})
  })

  it('requires ISO datetimes and slots lasting 15 minutes through four hours', () => {
    for (const minutes of [15, 30, 240]) {
      const input = { ...slot, endsAt: new Date(Date.parse(slot.startsAt) + minutes * 60_000).toISOString() }
      assert.deepEqual(parseInput(slotSchema, input), input)
    }
    for (const minutes of [-30, 0, 14, 241]) {
      invalid(slotSchema, { ...slot, endsAt: new Date(Date.parse(slot.startsAt) + minutes * 60_000).toISOString() })
    }
    invalid(slotSchema, { ...slot, doctorId: 'invalid' })
    invalid(slotSchema, { ...slot, startsAt: '2027-01-01 10:00:00' })
    invalid(slotSchema, { ...slot, endsAt: 'not-a-date' })
    invalid(slotSchema, { ...slot, active: true })
  })

  it('exposes consistent ServiceError metadata', () => {
    const error = new ServiceError(409, 'Conflict')
    assert.ok(error instanceof Error)
    assert.equal(error.name, 'ServiceError')
    assert.equal(error.statusCode, 409)
    assert.equal(error.message, 'Conflict')
  })
})