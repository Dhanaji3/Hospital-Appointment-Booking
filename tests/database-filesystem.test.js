import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDatabase } from '../packages/database/index.js'
import { migrate } from '../packages/database/schema.js'

test('a fresh checkout creates missing database parents and persists data across reopening', async () => {
  const root = await mkdtemp(join(tmpdir(), 'asterwell-filesystem-'))
  const dataDir = join(root, 'missing-parent', '.data', 'postgres')
  let db
  try {
    db = await createDatabase({ dataDir })
    await migrate(db)
    await db.query('CREATE TABLE filesystem_probe (value text NOT NULL)')
    await db.query('INSERT INTO filesystem_probe(value) VALUES($1)', ['synthetic startup check'])
    await db.close()
    db = null
    db = await createDatabase({ dataDir })
    await migrate(db)
    assert.deepEqual((await db.query('SELECT value FROM filesystem_probe')).rows, [{ value: 'synthetic startup check' }])
    assert.deepEqual((await db.query('SELECT version FROM schema_migrations')).rows, [{ version: 1 }])
  } finally {
    if (db) await db.close()
    await rm(root, { recursive: true, force: true })
  }
})