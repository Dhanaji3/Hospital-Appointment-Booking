import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'
import { ServiceError } from '../packages/contracts/index.js'
import { createDatabase } from '../packages/database/index.js'
import { migrate } from '../packages/database/schema.js'
import { seedDemo } from '../packages/database/seed.js'
import { createServices } from '../packages/database/services.js'
import { hashToken, rateLimitKey, verifyPassword } from '../packages/database/security.js'

const demoPassword = 'DemoCare!2026'
const patientPassword = 'SyntheticPatient!2026'
const status = (promise, expected) => assert.rejects(promise, error => {
  assert.ok(error instanceof ServiceError)
  assert.equal(error.statusCode, expected)
  return true
})
const publicUser = user => {
  assert.deepEqual(Object.keys(user).sort(), ['doctorId', 'email', 'id', 'name', 'role'])
  assert.match(user.id, /^[a-f0-9-]{36}$/)
}
const dateOf = slot => slot.startsAt.slice(0, 10)
const shift = (value, minutes) => new Date(Date.parse(value) + minutes * 60_000).toISOString()

// No DATABASE_URL fallback and no .env loading. PGlite is always in memory.
// TEST_DATABASE_URL is explicitly opt-in; its suite creates a random schema,
// sets search_path on EVERY pooled connection, and drops only that schema.
for (const backend of [
  { name: 'isolated in-memory PGlite', url: '', skip: false },
  { name: 'isolated PostgreSQL schema', url: process.env.TEST_DATABASE_URL, skip: !process.env.TEST_DATABASE_URL },
]) {
  describe(`database services: ${backend.name}`, { concurrency: false, skip: backend.skip }, () => {
    let db, services, owner, schema
    let patient, patientB, staff, clinician, admin, doctors, otherDoctor
    let nextSlot = 0
    const issuedTokens = []
    const remember = session => { issuedTokens.push(session.token); return session }
    const nextInput = (doctorId = clinician.user.doctorId) => {
      const start = new Date()
      start.setUTCDate(start.getUTCDate() + 30)
      start.setUTCHours(8, 0, 0, 0)
      start.setUTCMinutes(nextSlot++ * 60)
      return { doctorId, startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 30 * 60_000).toISOString() }
    }
    const freeSlot = (doctorId = clinician.user.doctorId, user = staff.user) => services.createSlot(user, nextInput(doctorId))
    const count = async (table, where = '', params = []) => {
      // table/where are test-owned constants, never user input.
      return Number((await db.query(`SELECT count(*) AS count FROM ${table} ${where}`, params)).rows[0].count)
    }

    before(async () => {
      if (backend.url) {
        schema = `asterwell_test_${randomBytes(12).toString('hex')}`
        owner = await createDatabase({ url: backend.url })
        await owner.query(`CREATE SCHEMA "${schema}"`)
        const scoped = new URL(backend.url)
        scoped.searchParams.set('options', `-csearch_path=${schema}`)
        db = await createDatabase({ url: scoped.toString() })
        assert.equal((await db.query('SELECT current_schema() AS name')).rows[0].name, schema)
      } else {
        db = await createDatabase({ url: '' })
      }
      await migrate(db)
      await seedDemo(db)
      services = createServices(db)
      patient = remember(await services.login({ email: 'patient@demo.asterwell.test', password: demoPassword }))
      staff = remember(await services.login({ email: 'staff@demo.asterwell.test', password: demoPassword }))
      clinician = remember(await services.login({ email: 'clinician@demo.asterwell.test', password: demoPassword }))
      patientB = remember(await services.register({ name: 'Second Synthetic Patient', email: 'patient-b@example.test', password: patientPassword }))
      // Admin access is provisioned in the fixture, never through registration.
      const provisioned = remember(await services.register({ name: 'Synthetic Admin', email: 'admin@example.test', password: patientPassword }))
      await db.query("UPDATE users SET role='admin' WHERE id=$1", [provisioned.user.id])
      await services.logout(provisioned.token)
      admin = remember(await services.login({ email: 'admin@example.test', password: patientPassword }))
      doctors = await services.listDoctors()
      otherDoctor = doctors.find(doctor => doctor.id !== clinician.user.doctorId)
      assert.ok(otherDoctor)
    })

    after(async () => {
      try {
        await db?.close()
      } finally {
        if (owner) {
          try { await owner.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`) }
          finally { await owner.close() }
        }
      }
    })

    it('applies migrations and demo seeds idempotently without changing existing identities or credentials', async () => {
      const snapshot = async () => ({
        users: (await db.query('SELECT id,email,role,password_hash FROM users ORDER BY id')).rows,
        departments: (await db.query('SELECT * FROM departments ORDER BY id')).rows,
        doctors: (await db.query('SELECT * FROM doctors ORDER BY id')).rows,
        slots: (await db.query('SELECT * FROM slots ORDER BY id')).rows,
        sessions: (await db.query('SELECT * FROM sessions ORDER BY token_hash')).rows,
        audits: await count('audit_events'),
      })
      const original = await snapshot()
      assert.equal(original.departments.length, 4)
      assert.equal(original.doctors.length, 4)
      assert.equal(original.slots.length, 280)
      await migrate(db)
      await migrate(db)
      await seedDemo(db)
      await seedDemo(db)
      assert.deepEqual(await snapshot(), original)
      assert.deepEqual((await db.query('SELECT version FROM schema_migrations ORDER BY version')).rows, [{ version: 1 }])
      assert.deepEqual(await services.getSession(clinician.token), clinician.user)
    })

    it('authenticates seeded users with real sessions and a linked clinician identity', async () => {
      for (const [session, role] of [[patient, 'patient'], [staff, 'receptionist'], [clinician, 'clinician'], [admin, 'admin']]) {
        assert.equal(session.user.role, role)
        publicUser(session.user)
        assert.match(session.token, /^[a-f0-9]{64}$/)
        assert.ok(Date.parse(session.expiresAt) > Date.now())
        assert.ok(Date.parse(session.expiresAt) <= Date.now() + 24 * 3600_000)
        assert.deepEqual(await services.getSession(session.token), session.user)
        const stored = (await db.query('SELECT token_hash,user_id FROM sessions WHERE token_hash=$1', [hashToken(session.token)])).rows
        assert.deepEqual(stored, [{ token_hash: hashToken(session.token), user_id: session.user.id }])
        assert.notEqual(stored[0].token_hash, session.token)
      }
      assert.ok(clinician.user.doctorId)
      assert.equal(patient.user.doctorId, null)
      assert.ok(doctors.some(doctor => doctor.id === clinician.user.doctorId))
    })

    it('registers only patients, hashes passwords, normalizes emails, and prevents duplicate identities', async () => {
      const input = { name: '  Fresh Synthetic Patient  ', email: 'FRESH@EXAMPLE.TEST', password: patientPassword }
      for (const role of ['admin', 'clinician', 'receptionist']) await status(services.register({ ...input, role }), 400)
      assert.equal(await count('users', 'WHERE email=$1', ['fresh@example.test']), 0)
      const registered = remember(await services.register(input))
      assert.equal(registered.user.name, 'Fresh Synthetic Patient')
      assert.equal(registered.user.email, 'fresh@example.test')
      assert.equal(registered.user.role, 'patient')
      publicUser(registered.user)
      const row = (await db.query('SELECT * FROM users WHERE id=$1', [registered.user.id])).rows[0]
      assert.notEqual(row.password_hash, patientPassword)
      assert.equal(await verifyPassword(patientPassword, row.password_hash), true)
      assert.deepEqual(await services.getSession(registered.token), registered.user)
      await status(services.register({ ...input, email: 'fresh@example.test' }), 409)
      assert.equal(await count('users', 'WHERE email=$1', ['fresh@example.test']), 1)
      const login = remember(await services.login({ email: input.email, password: input.password }))
      assert.equal(login.user.id, registered.user.id)
      assert.notEqual(login.token, registered.token)
    })

    it('uses the same authentication failure for incorrect passwords and unknown accounts', async () => {
      const failures = await Promise.allSettled([
        services.login({ email: 'patient@demo.asterwell.test', password: 'DefinitelyIncorrect!2026' }),
        services.login({ email: 'unknown@example.test', password: 'DefinitelyIncorrect!2026' }),
      ])
      for (const result of failures) {
        assert.equal(result.status, 'rejected')
        assert.ok(result.reason instanceof ServiceError)
        assert.equal(result.reason.statusCode, 401)
      }
      assert.equal(failures[0].reason.message, failures[1].reason.message)
      await status(services.login({ email: 'invalid', password: '' }), 400)
    })

    it('expires sessions and rejects absent, malformed, altered, and unknown tokens', async () => {
      const login = remember(await services.login({ email: 'patient@demo.asterwell.test', password: demoPassword }))
      const altered = `${login.token[0] === 'a' ? 'b' : 'a'}${login.token.slice(1)}`
      for (const token of [undefined, null, '', 'not-a-token', 'g'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), altered, '0'.repeat(64)]) {
        assert.equal(await services.getSession(token), null)
      }
      await db.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE token_hash=$1", [hashToken(login.token)])
      assert.equal(await services.getSession(login.token), null)
      const fresh = remember(await services.login({ email: 'patient@demo.asterwell.test', password: demoPassword }))
      assert.notEqual(fresh.token, login.token)
      assert.equal(await count('sessions', 'WHERE token_hash=$1', [hashToken(login.token)]), 0)
      assert.deepEqual(await services.getSession(fresh.token), fresh.user)
    })

    it('revokes only the logged-out session and makes logout idempotent', async () => {
      const first = remember(await services.login({ email: 'patient@demo.asterwell.test', password: demoPassword }))
      const second = remember(await services.login({ email: 'patient@demo.asterwell.test', password: demoPassword }))
      const beforeLogout = await count('audit_events', "WHERE actor_id=$1 AND action='session.logout'", [first.user.id])
      await services.logout(first.token)
      await services.logout(first.token)
      await services.logout(undefined)
      await services.logout('0'.repeat(64))
      assert.equal(await services.getSession(first.token), null)
      assert.deepEqual(await services.getSession(second.token), second.user)
      assert.equal(await count('sessions', 'WHERE token_hash=$1', [hashToken(first.token)]), 0)
      assert.equal(await count('audit_events', "WHERE actor_id=$1 AND action='session.logout'", [first.user.id]), beforeLogout + 1)
    })

    it('exposes a public directory without account data and parameterizes literal search filters', async () => {
      const departments = await services.listDepartments()
      assert.equal(departments.length, 4)
      for (const department of departments) {
        assert.equal(department.doctor_count, 1)
        const filtered = await services.listDoctors({ department: department.id })
        assert.equal(filtered.length, 1)
        assert.equal(filtered[0].departmentId, department.id)
      }
      const matching = await services.listDoctors({ q: '  cHeN  ' })
      assert.equal(matching.length, 1)
      assert.equal(matching[0].id, clinician.user.doctorId)
      for (const q of ["' OR 1=1 --", '%', '_', '\\', 'no-such-doctor']) assert.deepEqual(await services.listDoctors({ q }), [])
      for (const doctor of doctors) {
        assert.equal('user_id' in doctor, false)
        assert.equal('email' in doctor, false)
        assert.equal('password_hash' in doctor, false)
        assert.equal('token' in doctor, false)
      }
      await status(services.listDoctors({ department: 'invalid' }), 400)
      await status(services.listSlots('invalid', '2026-10-29'), 400)
      await status(services.listSlots(clinician.user.doctorId, '2026-02-30'), 400)
    })

    it('rejects unauthenticated access and wrong-role service calls', async () => {
      const input = nextInput()
      const date = input.startsAt.slice(0, 10)
      const id = randomUUID()
      for (const call of [
        () => services.listAppointments(null), () => services.bookAppointment(null, { slotId: id }),
        () => services.cancelAppointment(null, id), () => services.staffSchedule(null, date),
        () => services.createSlot(null, input), () => services.deleteSlot(null, id),
      ]) await status(call(), 401)
      for (const user of [staff.user, clinician.user, admin.user]) {
        await status(services.listAppointments(user), 403)
        await status(services.bookAppointment(user, { slotId: id }), 403)
      }
      await status(services.staffSchedule(patient.user, date), 403)
      await status(services.createSlot(patient.user, input), 403)
      await status(services.deleteSlot(patient.user, id), 403)
    })

    it('prevents patient A from listing or cancelling patient B appointments', async () => {
      const slot = await freeSlot()
      const booking = await services.bookAppointment(patientB.user, { slotId: slot.id })
      assert.ok((await services.listAppointments(patientB.user)).some(item => item.id === booking.id))
      assert.equal((await services.listAppointments(patient.user)).some(item => item.id === booking.id), false)
      await status(services.cancelAppointment(patient.user, booking.id), 404)
      await status(services.cancelAppointment(patient.user, randomUUID()), 404)
      assert.equal(await count('appointments', "WHERE id=$1 AND status='confirmed'", [booking.id]), 1)
      assert.equal(await count('audit_events', "WHERE resource_id=$1 AND action='appointment.cancel'", [booking.id]), 0)
      await status(services.bookAppointment(patient.user, { slotId: slot.id, patientId: patientB.user.id }), 400)
    })

    it('scopes clinician schedule reads, creation, deletion, and cancellation to their own doctor', async () => {
      const own = await freeSlot(clinician.user.doctorId, clinician.user)
      const foreign = await freeSlot(otherDoctor.id)
      const ownBooking = await services.bookAppointment(patient.user, { slotId: own.id })
      const foreignBooking = await services.bookAppointment(patientB.user, { slotId: foreign.id })
      const schedule = await services.staffSchedule(clinician.user, dateOf(own))
      assert.ok(schedule.some(item => item.id === own.id && item.appointmentId === ownBooking.id))
      assert.ok(schedule.every(item => item.doctorId === clinician.user.doctorId))
      assert.equal(schedule.some(item => item.id === foreign.id), false)
      await status(services.staffSchedule(clinician.user, dateOf(foreign), otherDoctor.id), 403)
      await status(services.createSlot(clinician.user, nextInput(otherDoctor.id)), 403)
      await status(services.deleteSlot(clinician.user, foreign.id), 403)
      await status(services.cancelAppointment(clinician.user, foreignBooking.id), 403)
      assert.equal((await services.cancelAppointment(clinician.user, ownBooking.id)).status, 'cancelled')
      await services.deleteSlot(clinician.user, own.id)
      assert.equal((await db.query('SELECT active FROM slots WHERE id=$1', [own.id])).rows[0].active, false)
      // A genuine clinician account without a doctor link must not see the clinic.
      const unlinked = remember(await services.register({ name: 'Unlinked Clinician', email: 'unlinked@example.test', password: patientPassword }))
      await db.query("UPDATE users SET role='clinician' WHERE id=$1", [unlinked.user.id])
      const identity = await services.getSession(unlinked.token)
      assert.equal(identity.role, 'clinician')
      assert.equal(identity.doctorId, null)
      assert.deepEqual(await services.staffSchedule(identity, dateOf(foreign)), [])
      await status(services.createSlot(identity, nextInput()), 403)
    })

    it('allows receptionist and admin clinic-wide scheduling with minimal patient fields', async () => {
      for (const user of [staff.user, admin.user]) {
        const own = await freeSlot(clinician.user.doctorId, user)
        const foreign = await freeSlot(otherDoctor.id, user)
        const booking = await services.bookAppointment(patient.user, { slotId: foreign.id })
        const schedule = await services.staffSchedule(user, dateOf(foreign))
        assert.ok(schedule.some(item => item.id === own.id))
        const occupied = schedule.find(item => item.id === foreign.id)
        assert.equal(occupied.appointmentId, booking.id)
        assert.equal(occupied.patientName, patient.user.name)
        assert.deepEqual(Object.keys(occupied).sort(), ['appointmentId', 'doctorId', 'doctorName', 'endsAt', 'id', 'patientName', 'startsAt'])
        const filtered = await services.staffSchedule(user, dateOf(foreign), otherDoctor.id)
        assert.ok(filtered.every(item => item.doctorId === otherDoctor.id))
        assert.equal((await services.cancelAppointment(user, booking.id)).status, 'cancelled')
        await services.deleteSlot(user, own.id)
        await services.deleteSlot(user, foreign.id)
      }
    })

    it('lets exactly one of two concurrent patients claim the same slot', async () => {
      const slot = await freeSlot()
      const results = await Promise.allSettled([
        services.bookAppointment(patient.user, { slotId: slot.id }),
        services.bookAppointment(patientB.user, { slotId: slot.id }),
      ])
      const succeeded = results.filter(result => result.status === 'fulfilled')
      const rejected = results.filter(result => result.status === 'rejected')
      assert.equal(succeeded.length, 1)
      assert.equal(rejected.length, 1)
      assert.ok(rejected[0].reason instanceof ServiceError)
      assert.equal(rejected[0].reason.statusCode, 409)
      assert.equal(await count('appointments', "WHERE slot_id=$1 AND status='confirmed'", [slot.id]), 1)
      assert.equal(await count('audit_events', "WHERE resource_id=$1 AND action='appointment.book'", [succeeded[0].value.id]), 1)
      assert.equal((await services.listSlots(slot.doctorId, dateOf(slot))).some(item => item.id === slot.id), false)
    })

    it('rejects overlapping patient bookings across doctors but permits touching boundaries', async () => {
      const input = nextInput()
      const first = await services.createSlot(staff.user, input)
      const overlap = await services.createSlot(staff.user, { doctorId: otherDoctor.id, startsAt: shift(input.startsAt, 15), endsAt: shift(input.endsAt, 15) })
      const adjacent = await services.createSlot(staff.user, { ...input, startsAt: input.endsAt, endsAt: shift(input.endsAt, 30) })
      await services.bookAppointment(patient.user, { slotId: first.id })
      await status(services.bookAppointment(patient.user, { slotId: overlap.id }), 409)
      assert.equal(await count('appointments', 'WHERE slot_id=$1', [overlap.id]), 0)
      assert.equal((await services.bookAppointment(patient.user, { slotId: adjacent.id })).status, 'confirmed')
    })

    it('serializes concurrent overlapping bookings by the same patient across different slots', async () => {
      const input = nextInput()
      const first = await services.createSlot(staff.user, input)
      const second = await services.createSlot(staff.user, { ...input, doctorId: otherDoctor.id })
      const results = await Promise.allSettled([first, second].map(slot => services.bookAppointment(patientB.user, { slotId: slot.id })))
      assert.equal(results.filter(result => result.status === 'fulfilled').length, 1)
      const failures = results.filter(result => result.status === 'rejected')
      assert.equal(failures.length, 1)
      assert.ok(failures[0].reason instanceof ServiceError)
      assert.equal(failures[0].reason.statusCode, 409)
      assert.equal(await count('appointments', "WHERE slot_id IN ($1,$2) AND status='confirmed'", [first.id, second.id]), 1)
    })

    it('makes a cancelled slot available for rebooking while retaining cancelled history', async () => {
      const slot = await freeSlot()
      const first = await services.bookAppointment(patient.user, { slotId: slot.id })
      assert.equal((await services.listSlots(slot.doctorId, dateOf(slot))).some(item => item.id === slot.id), false)
      const cancelled = await services.cancelAppointment(patient.user, first.id)
      assert.equal(cancelled.status, 'cancelled')
      await status(services.cancelAppointment(patient.user, first.id), 409)
      assert.ok((await services.listSlots(slot.doctorId, dateOf(slot))).some(item => item.id === slot.id))
      const second = await services.bookAppointment(patientB.user, { slotId: slot.id })
      assert.notEqual(second.id, first.id)
      assert.equal(second.status, 'confirmed')
      assert.ok((await services.listAppointments(patient.user)).some(item => item.id === first.id && item.status === 'cancelled'))
      assert.equal(await count('appointments', 'WHERE slot_id=$1', [slot.id]), 2)
      const history = (await db.query('SELECT cancelled_at FROM appointments WHERE id=$1', [first.id])).rows[0]
      assert.ok(history.cancelled_at)
    })

    it('refuses deletion of occupied slots, then allows deletion and reactivation after cancellation', async () => {
      const input = nextInput()
      const slot = await services.createSlot(staff.user, input)
      const booking = await services.bookAppointment(patient.user, { slotId: slot.id })
      await status(services.deleteSlot(staff.user, slot.id), 409)
      assert.equal((await db.query('SELECT active FROM slots WHERE id=$1', [slot.id])).rows[0].active, true)
      assert.equal(await count('audit_events', "WHERE action='slot.delete' AND resource_id=$1", [slot.id]), 0)
      await services.cancelAppointment(patient.user, booking.id)
      await services.deleteSlot(staff.user, slot.id)
      assert.equal((await services.listSlots(slot.doctorId, dateOf(slot))).some(item => item.id === slot.id), false)
      assert.equal((await services.staffSchedule(staff.user, dateOf(slot))).some(item => item.id === slot.id), false)
      await status(services.bookAppointment(patient.user, { slotId: slot.id }), 409)
      await status(services.deleteSlot(staff.user, slot.id), 404)
      const restored = await services.createSlot(staff.user, input)
      assert.equal(restored.id, slot.id)
      assert.equal((await services.bookAppointment(patient.user, { slotId: restored.id })).status, 'confirmed')
    })

    it('rejects overlapping doctor slots, including simultaneous creation, and validates future bounds', async () => {
      const input = nextInput()
      const original = await services.createSlot(staff.user, input)
      await status(services.createSlot(staff.user, input), 409)
      await status(services.createSlot(staff.user, { ...input, startsAt: shift(input.startsAt, -15), endsAt: shift(input.endsAt, 15) }), 409)
      await status(services.createSlot(staff.user, { ...input, startsAt: shift(input.startsAt, 5), endsAt: shift(input.endsAt, 5) }), 409)
      assert.equal(await count('slots', 'WHERE id=$1', [original.id]), 1)
      const concurrent = nextInput()
      const results = await Promise.allSettled([
        services.createSlot(staff.user, concurrent),
        services.createSlot(staff.user, { ...concurrent, startsAt: shift(concurrent.startsAt, 15), endsAt: shift(concurrent.endsAt, 15) }),
      ])
      assert.equal(results.filter(result => result.status === 'fulfilled').length, 1)
      const rejected = results.find(result => result.status === 'rejected')
      assert.ok(rejected?.reason instanceof ServiceError)
      assert.equal(rejected.reason.statusCode, 409)
      await status(services.createSlot(staff.user, { ...nextInput(), doctorId: randomUUID() }), 404)
      const past = new Date(Date.now() - 86400_000).toISOString()
      await status(services.createSlot(staff.user, { ...input, startsAt: past, endsAt: shift(past, 30) }), 400)
      const distant = new Date(Date.now() + 368 * 86400_000).toISOString()
      await status(services.createSlot(staff.user, { ...input, startsAt: distant, endsAt: shift(distant, 30) }), 400)
      await status(services.createSlot(staff.user, { ...input, endsAt: shift(input.startsAt, 5) }), 400)
    })

    it('does not expose or book inactive, nonexistent, or past slots, or cancel past appointments', async () => {
      const hidden = await freeSlot()
      await services.deleteSlot(staff.user, hidden.id)
      await status(services.bookAppointment(patient.user, { slotId: hidden.id }), 409)
      await status(services.bookAppointment(patient.user, { slotId: randomUUID() }), 409)
      await status(services.deleteSlot(staff.user, randomUUID()), 404)
      const past = await freeSlot()
      const booking = await services.bookAppointment(patient.user, { slotId: past.id })
      await db.query("UPDATE slots SET starts_at=now()-interval '2 hours',ends_at=now()-interval '90 minutes' WHERE id=$1", [past.id])
      await status(services.cancelAppointment(patient.user, booking.id), 409)
      await status(services.deleteSlot(staff.user, past.id), 409)
      await status(services.bookAppointment(patientB.user, { slotId: past.id }), 409)
      const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10)
      assert.deepEqual(await services.listSlots(clinician.user.doctorId, yesterday), [])
    })

    it('enforces schema constraints in addition to service checks', async () => {
      const slot = await freeSlot()
      await services.bookAppointment(patient.user, { slotId: slot.id })
      await assert.rejects(db.query('INSERT INTO appointments(id,slot_id,patient_id) VALUES($1,$2,$3)', [randomUUID(), slot.id, patientB.user.id]), { code: '23505' })
      await assert.rejects(db.query("UPDATE users SET role='superadmin' WHERE id=$1", [patient.user.id]), { code: '23514' })
      await assert.rejects(db.query("UPDATE users SET email='UPPER@EXAMPLE.TEST' WHERE id=$1", [patient.user.id]), { code: '23514' })
      await assert.rejects(db.query('INSERT INTO appointments(id,slot_id,patient_id) VALUES($1,$2,$3)', [randomUUID(), randomUUID(), patient.user.id]), { code: '23503' })
      await assert.rejects(db.query('UPDATE slots SET ends_at=starts_at WHERE id=$1', [slot.id]), { code: '23514' })
      assert.deepEqual(await services.getSession(patient.token), patient.user)
    })

    it('rolls back failed transactions and continues servicing queued queries afterward', async () => {
      const id = randomUUID()
      const failure = new Error('synthetic transaction failure')
      await assert.rejects(db.transaction(async tx => {
        await tx.query('INSERT INTO departments(id,name,description) VALUES($1,$2,$3)', [id, 'Rollback department', 'Synthetic'])
        await tx.query('INSERT INTO audit_events(id,actor_id,action,resource_id) VALUES($1,$2,$3,$4)', [randomUUID(), staff.user.id, 'test.rollback', id])
        throw failure
      }), error => error === failure)
      assert.equal(await count('departments', 'WHERE id=$1', [id]), 0)
      assert.equal(await count('audit_events', 'WHERE resource_id=$1', [id]), 0)
      await assert.rejects(db.transaction(async tx => {
        await tx.query('INSERT INTO departments(id,name,description) VALUES($1,$2,$3)', [id, 'Rollback department', 'Synthetic'])
        await tx.query('INSERT INTO departments(id,name,description) VALUES($1,$2,$3)', [id, 'Duplicate', 'Synthetic'])
      }), { code: '23505' })
      assert.equal(await count('departments', 'WHERE id=$1', [id]), 0)
      const committed = await db.transaction(async tx => {
        await tx.query('INSERT INTO departments(id,name,description) VALUES($1,$2,$3)', [id, 'Commit department', 'Synthetic'])
        return 'committed'
      })
      assert.equal(committed, 'committed')
      assert.equal(await count('departments', 'WHERE id=$1', [id]), 1)
      await db.query('DELETE FROM departments WHERE id=$1', [id])
    })

    it('atomically rolls back bookings and accounts when audit writes fail', async () => {
      const slot = await freeSlot()
      const auditCount = await count('audit_events')
      const sessionCount = await count('sessions')
      await db.exec(`
        CREATE FUNCTION test_reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'synthetic audit failure'; END;
        $$;
        CREATE TRIGGER test_reject_audit BEFORE INSERT ON audit_events
          FOR EACH ROW EXECUTE FUNCTION test_reject_audit();
      `)
      try {
        await assert.rejects(services.bookAppointment(patient.user, { slotId: slot.id }), /synthetic audit failure/)
        await assert.rejects(services.register({ name: 'Rolled Back Patient', email: 'rolled-back@example.test', password: patientPassword }), /synthetic audit failure/)
        assert.equal(await count('appointments', 'WHERE slot_id=$1', [slot.id]), 0)
        assert.equal(await count('users', 'WHERE email=$1', ['rolled-back@example.test']), 0)
        assert.equal(await count('sessions'), sessionCount)
        assert.equal(await count('audit_events'), auditCount)
      } finally {
        await db.exec('DROP TRIGGER test_reject_audit ON audit_events; DROP FUNCTION test_reject_audit();')
      }
      assert.equal((await services.bookAppointment(patient.user, { slotId: slot.id })).status, 'confirmed')
    })

    it('records mutation actor/action/resource IDs without passwords, tokens, or patient payloads', async () => {
      const registration = remember(await services.register({ name: 'Audit Synthetic Patient', email: 'audit@example.test', password: patientPassword }))
      const login = remember(await services.login({ email: registration.user.email, password: patientPassword }))
      const slot = await freeSlot()
      const booking = await services.bookAppointment(login.user, { slotId: slot.id })
      await services.cancelAppointment(login.user, booking.id)
      await services.deleteSlot(staff.user, slot.id)
      await services.logout(login.token)
      const events = (await db.query('SELECT * FROM audit_events ORDER BY created_at,id')).rows
      const actions = new Set(['account.register', 'session.login', 'session.logout', 'appointment.book', 'appointment.cancel', 'slot.create', 'slot.delete'])
      for (const event of events) {
        assert.deepEqual(Object.keys(event).sort(), ['action', 'actor_id', 'created_at', 'id', 'resource_id'])
        assert.ok(actions.has(event.action), event.action)
        assert.ok(event.actor_id)
        assert.ok(event.resource_id)
      }
      const patientEvents = events.filter(event => event.actor_id === login.user.id)
      assert.deepEqual(patientEvents.map(event => event.action).sort(), ['account.register', 'session.login', 'session.logout', 'appointment.book', 'appointment.cancel'].sort())
      for (const action of ['appointment.book', 'appointment.cancel']) {
        assert.ok(patientEvents.some(event => event.action === action && event.resource_id === booking.id))
      }
      for (const action of ['slot.create', 'slot.delete']) {
        assert.ok(events.some(event => event.actor_id === staff.user.id && event.action === action && event.resource_id === slot.id))
      }
      const serialized = JSON.stringify(events)
      const hashes = (await db.query('SELECT password_hash FROM users')).rows.map(row => row.password_hash)
      for (const value of [demoPassword, patientPassword, ...issuedTokens, ...hashes, registration.user.email, registration.user.name]) {
        assert.equal(serialized.includes(value), false)
      }
    })

    it('enforces default and custom auth limits and isolates identities', async () => {
      const key = rateLimitKey('synthetic-rate-secret', `default-${randomUUID()}`)
      for (let attempt = 0; attempt < 20; attempt++) await services.consumeAuthLimit(key)
      await status(services.consumeAuthLimit(key), 429)
      const custom = rateLimitKey('synthetic-rate-secret', `custom-${randomUUID()}`)
      for (let attempt = 0; attempt < 3; attempt++) await services.consumeAuthLimit(custom, 3)
      await status(services.consumeAuthLimit(custom, 3), 429)
      await services.consumeAuthLimit(rateLimitKey('synthetic-rate-secret', `other-${randomUUID()}`), 3)
      assert.equal((await db.query('SELECT hits FROM rate_limits WHERE key=$1', [key])).rows[0].hits, 21)
    })

    it('atomically counts concurrent auth attempts and resets expired windows without extending live windows', async () => {
      const key = rateLimitKey('synthetic-rate-secret', `concurrent-${randomUUID()}`)
      const results = await Promise.allSettled(Array.from({ length: 8 }, () => services.consumeAuthLimit(key, 3)))
      assert.equal(results.filter(result => result.status === 'fulfilled').length, 3)
      const failures = results.filter(result => result.status === 'rejected')
      assert.equal(failures.length, 5)
      for (const failure of failures) {
        assert.ok(failure.reason instanceof ServiceError)
        assert.equal(failure.reason.statusCode, 429)
      }
      const row = (await db.query('SELECT hits,expires_at FROM rate_limits WHERE key=$1', [key])).rows[0]
      assert.equal(row.hits, 8)
      await status(services.consumeAuthLimit(key, 3), 429)
      assert.equal(new Date((await db.query('SELECT expires_at FROM rate_limits WHERE key=$1', [key])).rows[0].expires_at).getTime(), new Date(row.expires_at).getTime())
      await db.query("UPDATE rate_limits SET expires_at=now()-interval '1 second' WHERE key=$1", [key])
      await services.consumeAuthLimit(key, 3)
      const reset = (await db.query('SELECT hits,expires_at FROM rate_limits WHERE key=$1', [key])).rows[0]
      assert.equal(reset.hits, 1)
      assert.ok(new Date(reset.expires_at).getTime() > Date.now())
    })
  })
}