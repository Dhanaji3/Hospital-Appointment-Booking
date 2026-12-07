import { fileURLToPath } from 'node:url'
import { createDatabase } from '../packages/database/index.js'
import { migrate } from '../packages/database/schema.js'
import { seedDemo } from '../packages/database/seed.js'

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) throw new Error('Production requires DATABASE_URL.')
const db = await createDatabase({ url: process.env.DATABASE_URL, dataDir: fileURLToPath(new URL('../.data/postgres', import.meta.url)) })
try {
  await migrate(db)
  if (process.argv.includes('--seed')) await seedDemo(db)
  console.log(process.argv.includes('--seed') ? 'Migrations and synthetic seed complete.' : 'Migrations complete.')
} finally { await db.close() }