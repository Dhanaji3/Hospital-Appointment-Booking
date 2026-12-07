import { randomUUID } from 'node:crypto'
import { ServiceError, parseInput, registerSchema, loginSchema, directorySchema, dateSchema, bookSchema, slotSchema, idSchema } from '@asterwell/contracts'
import { hashPassword, verifyPassword, generateSessionToken, hashToken } from './security.js'

const fail = (status, message) => { throw new ServiceError(status, message) }
const iso = value => new Date(value).toISOString()
const staffRoles = ['clinician', 'receptionist', 'admin']
const publicUser = row => ({ id: row.id, name: row.name, email: row.email, role: row.role, doctorId: row.doctor_id || null })
const slotView = row => ({ id: row.id, doctorId: row.doctor_id, doctorName: row.doctor_name, startsAt: iso(row.starts_at), endsAt: iso(row.ends_at), appointmentId: row.appointment_id || null, patientName: row.patient_name || null })
const appointmentView = row => ({ id: row.id, slotId: row.slot_id, doctorId: row.doctor_id, doctorName: row.doctor_name, specialty: row.specialty, department: row.department, startsAt: iso(row.starts_at), endsAt: iso(row.ends_at), status: row.status, patientName: row.patient_name })
const appointmentSelect = `SELECT a.*, s.doctor_id, s.starts_at, s.ends_at, d.name AS doctor_name, d.specialty, dep.name AS department, u.name AS patient_name
  FROM appointments a JOIN slots s ON s.id=a.slot_id JOIN doctors d ON d.id=s.doctor_id
  JOIN departments dep ON dep.id=d.department_id JOIN users u ON u.id=a.patient_id`

function requireUser(user, roles) {
  if (!user) fail(401, 'Please sign in to continue.')
  if (roles && !roles.includes(user.role)) fail(403, 'You do not have access to this area.')
}
function requireDoctor(user, doctorId) {
  requireUser(user, staffRoles)
  if (user.role === 'clinician' && user.doctorId !== doctorId) fail(403, 'You can only manage your own schedule.')
}
function dayRange(value) {
  const date = parseInput(dateSchema, value)
  const start = new Date(`${date}T00:00:00Z`)
  return [start.toISOString(), new Date(start.getTime() + 86400_000).toISOString()]
}
async function audit(tx, actorId, action, resourceId) {
  await tx.query('INSERT INTO audit_events(id,actor_id,action,resource_id) VALUES($1,$2,$3,$4)', [randomUUID(), actorId, action, resourceId])
}
async function newSession(tx, user) {
  const token = generateSessionToken()
  const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString()
  await tx.query('DELETE FROM sessions WHERE expires_at <= now()')
  await tx.query('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)', [hashToken(token), user.id, expiresAt])
  return { user: publicUser(user), token, expiresAt }
}

export function createServices(db) {
  let dummyHash
  return {
    async register(input) {
      const data = parseInput(registerSchema, input)
      const passwordHash = await hashPassword(data.password)
      try {
        return await db.transaction(async tx => {
          const user = (await tx.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'patient') RETURNING *", [randomUUID(), data.name, data.email, passwordHash])).rows[0]
          await audit(tx, user.id, 'account.register', user.id)
          return newSession(tx, user)
        })
      } catch (error) {
        if (error.code === '23505') fail(409, 'An account could not be created with these details. Try signing in.')
        throw error
      }
    },
    async login(input) {
      const data = parseInput(loginSchema, input)
      const user = (await db.query('SELECT u.*,d.id AS doctor_id FROM users u LEFT JOIN doctors d ON d.user_id=u.id WHERE u.email=$1', [data.email])).rows[0]
      dummyHash ||= hashPassword(generateSessionToken())
      const valid = await verifyPassword(data.password, user?.password_hash || await dummyHash)
      if (!user || !valid) fail(401, 'Email or password is incorrect.')
      return db.transaction(async tx => {
        await audit(tx, user.id, 'session.login', user.id)
        return newSession(tx, user)
      })
    },
    async getSession(token) {
      if (!/^[a-f0-9]{64}$/.test(token || '')) return null
      const row = (await db.query('SELECT u.*,d.id AS doctor_id FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN doctors d ON d.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now()', [hashToken(token)])).rows[0]
      return row ? publicUser(row) : null
    },
    async logout(token) {
      if (!token) return
      await db.transaction(async tx => {
        const row = (await tx.query('DELETE FROM sessions WHERE token_hash=$1 RETURNING user_id', [hashToken(token)])).rows[0]
        if (row) await audit(tx, row.user_id, 'session.logout', row.user_id)
      })
    },
    async consumeAuthLimit(key, limit = 20) {
      const row = (await db.query(`INSERT INTO rate_limits(key,hits,expires_at) VALUES($1,1,now()+interval '15 minutes')
        ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.expires_at<=now() THEN 1 ELSE rate_limits.hits+1 END,
        expires_at=CASE WHEN rate_limits.expires_at<=now() THEN now()+interval '15 minutes' ELSE rate_limits.expires_at END RETURNING hits`, [key])).rows[0]
      if (row.hits > limit) fail(429, 'Too many sign-in attempts. Please try again in 15 minutes.')
    },
    async listDepartments() {
      return (await db.query('SELECT dep.*,count(d.id)::integer AS doctor_count FROM departments dep LEFT JOIN doctors d ON d.department_id=dep.id GROUP BY dep.id ORDER BY dep.name')).rows
    },
    async listDoctors(input = {}) {
      const data = parseInput(directorySchema, input)
      const rows = (await db.query(`SELECT d.*, dep.name AS department FROM doctors d JOIN departments dep ON dep.id=d.department_id
        WHERE ($1::text='' OR d.name ILIKE $2 OR d.specialty ILIKE $2) AND ($3::uuid IS NULL OR d.department_id=$3) ORDER BY d.name LIMIT 100`, [data.q || '', `%${(data.q || '').replace(/[\\%_]/g, '\\$&')}%`, data.department || null])).rows
      return rows.map(row => ({ id: row.id, name: row.name, specialty: row.specialty, department: row.department, departmentId: row.department_id, bio: row.bio, initials: row.initials, color: row.color, experience: row.experience, location: row.location, fee: row.fee }))
    },
    async listSlots(doctorId, date) {
      parseInput(idSchema, doctorId)
      const [start, end] = dayRange(date)
      return (await db.query(`SELECT s.* FROM slots s WHERE s.doctor_id=$1 AND s.active AND s.starts_at>now() AND s.starts_at >= $2 AND s.starts_at<$3
        AND NOT EXISTS(SELECT 1 FROM appointments a WHERE a.slot_id=s.id AND a.status='confirmed') ORDER BY s.starts_at`, [doctorId, start, end])).rows.map(slotView)
    },
    async listAppointments(user) {
      requireUser(user, ['patient'])
      return (await db.query(`${appointmentSelect} WHERE a.patient_id=$1 ORDER BY s.starts_at DESC LIMIT 200`, [user.id])).rows.map(appointmentView)
    },
    async bookAppointment(user, input) {
      requireUser(user, ['patient'])
      const data = parseInput(bookSchema, input)
      try {
        return await db.transaction(async tx => {
          // Serialize bookings by patient as well as by slot.
          await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [user.id])
          const slot = (await tx.query('SELECT * FROM slots WHERE id=$1 FOR UPDATE', [data.slotId])).rows[0]
          if (!slot || !slot.active || new Date(slot.starts_at).getTime() <= Date.now()) fail(409, 'This appointment time is no longer available.')
          const conflicts = (await tx.query(`SELECT a.id FROM appointments a JOIN slots s ON s.id=a.slot_id WHERE a.status='confirmed'
            AND (a.slot_id=$1 OR (a.patient_id=$2 AND s.starts_at<$4 AND s.ends_at>$3))`, [slot.id, user.id, slot.starts_at, slot.ends_at])).rows
          if (conflicts.length) fail(409, 'This time is booked or overlaps one of your appointments. Please choose another time.')
          const id = randomUUID()
          await tx.query('INSERT INTO appointments(id,slot_id,patient_id) VALUES($1,$2,$3)', [id, slot.id, user.id])
          await audit(tx, user.id, 'appointment.book', id)
          return appointmentView((await tx.query(`${appointmentSelect} WHERE a.id=$1`, [id])).rows[0])
        })
      } catch (error) {
        if (error.code === '23505') fail(409, 'This appointment time has just been booked. Please choose another time.')
        throw error
      }
    },
    async cancelAppointment(user, appointmentId) {
      requireUser(user)
      parseInput(idSchema, appointmentId)
      return db.transaction(async tx => {
        const row = (await tx.query(`${appointmentSelect} WHERE a.id=$1 FOR UPDATE OF a,s`, [appointmentId])).rows[0]
        if (!row) fail(404, 'Appointment not found.')
        if (user.role === 'patient') {
          if (row.patient_id !== user.id) fail(404, 'Appointment not found.')
        } else requireDoctor(user, row.doctor_id)
        if (row.status !== 'confirmed' || new Date(row.starts_at).getTime() <= Date.now()) fail(409, 'Only upcoming confirmed appointments can be cancelled.')
        await tx.query("UPDATE appointments SET status='cancelled',cancelled_at=now() WHERE id=$1", [appointmentId])
        await audit(tx, user.id, 'appointment.cancel', appointmentId)
        return appointmentView({ ...row, status: 'cancelled' })
      })
    },
    async staffSchedule(user, date, doctorId) {
      requireUser(user, staffRoles)
      const [start, end] = dayRange(date)
      if (doctorId) { parseInput(idSchema, doctorId); requireDoctor(user, doctorId) }
      if (user.role === 'clinician' && !user.doctorId) return []
      const filter = user.role === 'clinician' ? user.doctorId : doctorId || null
      return (await db.query(`SELECT s.*, d.name AS doctor_name, a.id AS appointment_id, u.name AS patient_name FROM slots s JOIN doctors d ON d.id=s.doctor_id
        LEFT JOIN appointments a ON a.slot_id=s.id AND a.status='confirmed' LEFT JOIN users u ON u.id=a.patient_id
        WHERE s.active AND s.starts_at >= $1 AND s.starts_at<$2 AND ($3::uuid IS NULL OR s.doctor_id=$3) ORDER BY s.starts_at,d.name LIMIT 500`, [start, end, filter])).rows.map(slotView)
    },
    async createSlot(user, input) {
      const data = parseInput(slotSchema, input)
      requireDoctor(user, data.doctorId)
      if (Date.parse(data.startsAt) <= Date.now() || Date.parse(data.endsAt) > Date.now() + 366 * 86400_000) fail(400, 'Choose a future time within the next year.')
      return db.transaction(async tx => {
        const doctor = (await tx.query('SELECT id FROM doctors WHERE id=$1 FOR UPDATE', [data.doctorId])).rows[0]
        if (!doctor) fail(404, 'Doctor not found.')
        const overlap = (await tx.query('SELECT id FROM slots WHERE doctor_id=$1 AND active AND starts_at<$3 AND ends_at>$2', [data.doctorId, data.startsAt, data.endsAt])).rows.length
        if (overlap) fail(409, 'This slot overlaps the existing schedule.')
        const row = (await tx.query(`INSERT INTO slots(id,doctor_id,starts_at,ends_at) VALUES($1,$2,$3,$4)
          ON CONFLICT(doctor_id,starts_at) DO UPDATE SET active=true,ends_at=EXCLUDED.ends_at RETURNING *`, [randomUUID(), data.doctorId, data.startsAt, data.endsAt])).rows[0]
        await audit(tx, user.id, 'slot.create', row.id)
        return slotView(row)
      })
    },
    async deleteSlot(user, slotId) {
      requireUser(user, staffRoles)
      parseInput(idSchema, slotId)
      return db.transaction(async tx => {
        const slot = (await tx.query('SELECT * FROM slots WHERE id=$1 FOR UPDATE', [slotId])).rows[0]
        if (!slot || !slot.active) fail(404, 'Slot not found.')
        requireDoctor(user, slot.doctor_id)
        if (new Date(slot.starts_at).getTime() <= Date.now()) fail(409, 'Past slots cannot be removed.')
        if ((await tx.query("SELECT id FROM appointments WHERE slot_id=$1 AND status='confirmed'", [slotId])).rows.length) fail(409, 'Cancel the booked appointment before removing this slot.')
        await tx.query('UPDATE slots SET active=false WHERE id=$1', [slotId])
        await audit(tx, user.id, 'slot.delete', slotId)
      })
    }
  }
}