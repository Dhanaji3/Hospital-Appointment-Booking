import { randomUUID } from 'node:crypto'
import { hashPassword } from './security.js'

export async function seedDemo(db) {
  if (process.env.NODE_ENV === 'production') throw new Error('Synthetic account seeding is forbidden in production.')
  const passwordHash = await hashPassword('DemoCare!2026')
  await db.transaction(async tx => {
    const people = [ ['Demo Patient', 'patient', 'patient'], ['Demo Receptionist', 'staff', 'receptionist'], ['Dr. Maya Chen', 'clinician', 'clinician'] ]
    const users = {}
    for (const [name, local, role] of people) {
      users[role] = (await tx.query(`INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id`, [randomUUID(), name, `${local}@demo.asterwell.test`, passwordHash, role])).rows[0].id
    }
    const directory = [
      ['Cardiology', 'Heart health, with care at every step.', 'Dr. Maya Chen', 'Cardiologist', 'MC', 'sage'],
      ['Neurology', 'Thoughtful specialist support for your nervous system.', 'Dr. James Okafor', 'Neurologist', 'JO', 'sand'],
      ['Orthopedics', 'Helping you move more comfortably.', 'Dr. Elena Rivera', 'Orthopedic specialist', 'ER', 'mint'],
      ['Primary care', 'A trusted starting point for everyday health.', 'Dr. Samir Patel', 'Family medicine', 'SP', 'rose']
    ]
    for (const [index, item] of directory.entries()) {
      const [name, description, doctorName, specialty, initials, color] = item
      const departmentId = (await tx.query('INSERT INTO departments(id,name,description) VALUES($1,$2,$3) ON CONFLICT(name) DO UPDATE SET description=EXCLUDED.description RETURNING id', [randomUUID(), name, description])).rows[0].id
      let doctor = (await tx.query('SELECT id FROM doctors WHERE department_id=$1 AND name=$2', [departmentId, doctorName])).rows[0]
      if (!doctor) doctor = (await tx.query(`INSERT INTO doctors(id,user_id,department_id,name,specialty,bio,initials,color,experience,location,fee)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [randomUUID(), index === 0 ? users.clinician : null, departmentId, doctorName, specialty, 'Synthetic demonstration profile. This is not a verified clinician or medical service.', initials, color, '12 years', 'Asterwell · Demo clinic', 0])).rows[0]
      for (let day = 1; day <= 14; day++) {
        for (const hour of [9, 10, 11, 14, 15]) {
          const start = new Date()
          start.setUTCDate(start.getUTCDate() + day)
          start.setUTCHours(hour, 0, 0, 0)
          const end = new Date(start.getTime() + 30 * 60_000)
          await tx.query('INSERT INTO slots(id,doctor_id,starts_at,ends_at) VALUES($1,$2,$3,$4) ON CONFLICT(doctor_id,starts_at) DO NOTHING', [randomUUID(), doctor.id, start.toISOString(), end.toISOString()])
        }
      }
    }
  })
}