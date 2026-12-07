import { createDatabase } from '@asterwell/database'
import { createServices } from '@asterwell/database/services'
import { migrate } from '@asterwell/database/schema'
import { seedDemo } from '@asterwell/database/seed'
import { validateRuntime } from '@asterwell/database/security'

export default defineNitroPlugin(nitroApp => {
  const config = useRuntimeConfig()
  // DATABASE_URL is also used by migration tooling, and must be read at startup,
  // not captured solely from the environment used to build the artifact.
  const databaseUrl = process.env.DATABASE_URL || config.databaseUrl
  const production = process.env.NODE_ENV === 'production'
  const demoMode = config.demoMode === true || config.demoMode === 'true'
  validateRuntime({ production, databaseUrl, sessionSecret: config.sessionSecret, demoMode, siteUrl: config.siteUrl })
  const ready = (async () => {
    const db = await createDatabase({ url: databaseUrl, dataDir: config.databaseDataDir })
    try {
      if (production) {
        const version = (await db.query('SELECT version FROM schema_migrations WHERE version=1')).rows[0]
        if (!version) throw new Error('Database migration is required before startup.')
      } else {
        await migrate(db)
        if (demoMode) await seedDemo(db)
      }
      return { db, services: createServices(db) }
    } catch (error) { await db.close(); throw error }
  })()
  // Nitro does not await asynchronous plugin setup. Install hooks synchronously
  // and make the first request (including health checks) await initialization.
  ready.catch(() => {
    // Never log connection strings, SQL payloads, account data, or session tokens.
    console.error('[hospital] Database initialization failed; check connectivity, migrations, and data-directory permissions.')
  })
  nitroApp.hooks.hook('request', async event => {
    try { event.context.hospital = (await ready).services }
    catch { throw createError({ statusCode: 503, statusMessage: 'The service is unavailable. Please contact the administrator.' }) }
  })
  nitroApp.hooks.hook('close', async () => {
    const result = await ready.catch(() => null)
    if (result) await result.db.close()
  })
})