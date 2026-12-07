import { test } from 'node:test'
import assert from 'node:assert/strict'

test('Nitro installs request hooks synchronously and the first request awaits database readiness', async () => {
  const saved = {
    defineNitroPlugin: globalThis.defineNitroPlugin,
    useRuntimeConfig: globalThis.useRuntimeConfig,
    createError: globalThis.createError,
    nodeEnv: process.env.NODE_ENV,
    databaseUrl: process.env.DATABASE_URL,
  }
  const hooks = new Map()
  process.env.NODE_ENV = 'test'
  delete process.env.DATABASE_URL
  globalThis.defineNitroPlugin = callback => callback
  globalThis.useRuntimeConfig = () => ({ databaseDataDir: 'memory://', demoMode: false })
  globalThis.createError = data => Object.assign(new Error(data.statusMessage), data)
  try {
    const { default: plugin } = await import('../apps/public/server/plugins/hospital.js')
    const result = plugin({ hooks: { hook: (name, callback) => hooks.set(name, callback) } })
    assert.equal(result, undefined)
    assert.equal(typeof hooks.get('request'), 'function')
    assert.equal(typeof hooks.get('close'), 'function')
    const first = { context: {} }
    const second = { context: {} }
    await Promise.all([hooks.get('request')(first), hooks.get('request')(second)])
    assert.equal(first.context.hospital, second.context.hospital)
    assert.deepEqual(await first.context.hospital.listDepartments(), [])
    const account = await first.context.hospital.register({ name: 'Startup Test', email: 'startup@demo.asterwell.test', password: 'SyntheticPassphrase2026!' })
    assert.equal((await second.context.hospital.getSession(account.token)).user, undefined)
    assert.equal((await second.context.hospital.getSession(account.token)).id, account.user.id)
  } finally {
    await hooks.get('close')?.()
    for (const key of ['defineNitroPlugin', 'useRuntimeConfig', 'createError']) {
      if (saved[key] === undefined) delete globalThis[key]
      else globalThis[key] = saved[key]
    }
    if (saved.nodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = saved.nodeEnv
    if (saved.databaseUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = saved.databaseUrl
  }
})