export async function migrate(db) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
  await db.transaction(async tx => {
    await tx.exec('LOCK TABLE schema_migrations IN EXCLUSIVE MODE')
    if ((await tx.query('SELECT version FROM schema_migrations WHERE version=1')).rows.length) return
    await tx.exec(`
      CREATE TABLE users (
        id uuid PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL CHECK (email = lower(email)),
        password_hash text NOT NULL, role text NOT NULL DEFAULT 'patient' CHECK (role IN ('patient','clinician','receptionist','admin')),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE departments (id uuid PRIMARY KEY, name text NOT NULL UNIQUE, description text NOT NULL);
      CREATE TABLE doctors (
        id uuid PRIMARY KEY, user_id uuid UNIQUE REFERENCES users(id), department_id uuid NOT NULL REFERENCES departments(id),
        name text NOT NULL, specialty text NOT NULL, bio text NOT NULL, initials text NOT NULL,
        color text NOT NULL DEFAULT 'sage', experience text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '', fee integer NOT NULL DEFAULT 0
      );
      CREATE TABLE sessions (
        token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX sessions_expiry ON sessions(expires_at);
      CREATE TABLE slots (
        id uuid PRIMARY KEY, doctor_id uuid NOT NULL REFERENCES doctors(id), starts_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL, active boolean NOT NULL DEFAULT true, CHECK (ends_at > starts_at),
        UNIQUE(doctor_id, starts_at)
      );
      CREATE INDEX slots_doctor_time ON slots(doctor_id, starts_at) WHERE active;
      CREATE TABLE appointments (
        id uuid PRIMARY KEY, slot_id uuid NOT NULL REFERENCES slots(id), patient_id uuid NOT NULL REFERENCES users(id),
        status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')),
        created_at timestamptz NOT NULL DEFAULT now(), cancelled_at timestamptz
      );
      CREATE UNIQUE INDEX one_booking_per_slot ON appointments(slot_id) WHERE status='confirmed';
      CREATE INDEX appointments_patient ON appointments(patient_id);
      CREATE TABLE audit_events (
        id uuid PRIMARY KEY, actor_id uuid REFERENCES users(id), action text NOT NULL, resource_id uuid,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE rate_limits (key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL);
      INSERT INTO schema_migrations(version) VALUES(1);
    `)
  })
}