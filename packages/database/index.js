import pg from 'pg'
import { PGlite } from '@electric-sql/pglite'
import { mkdir } from 'node:fs/promises'

export async function createDatabase({ url = '', dataDir } = {}) {
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000 })
    return {
      query: (text, params = []) => pool.query(text, params),
      exec: text => pool.query(text),
      async transaction(callback) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const result = await callback({ query: (text, params = []) => client.query(text, params), exec: text => client.query(text) })
          await client.query('COMMIT')
          return result
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally { client.release() }
      },
      close: () => pool.end()
    }
  }
  // PGlite creates its own data directory, but not missing parent directories.
  // A fresh checkout does not contain the gitignored .data/ hierarchy.
  if (dataDir && dataDir !== 'memory://') await mkdir(dataDir, { recursive: true })
  const engine = new PGlite(dataDir)
  await engine.waitReady
  // PGlite has one connection. Serialize all operations, including transactions.
  let tail = Promise.resolve()
  function serial(callback) {
    const next = tail.then(callback)
    tail = next.catch(() => {})
    return next
  }
  return {
    query: (text, params = []) => serial(() => engine.query(text, params)),
    exec: text => serial(() => engine.exec(text)),
    transaction: callback => serial(() => engine.transaction(tx => callback({
      query: (text, params = []) => tx.query(text, params), exec: text => tx.exec(text)
    }))),
    close: () => serial(() => engine.close())
  }
}