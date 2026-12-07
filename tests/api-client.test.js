import { test } from 'node:test'
import assert from 'node:assert/strict'
import { useHospitalApi } from '../packages/ui/app/composables/useHospitalApi.js'

test('API client always uses the same-origin root API instead of a portal base', async () => {
  const previous = globalThis.$fetch
  const calls = []
  globalThis.$fetch = async (url, options) => { calls.push({ url, options }); return { ok: true } }
  try {
    const api = useHospitalApi()
    assert.deepEqual(await api('/auth/me'), { ok: true })
    await api('/appointments', { method: 'post', baseURL: '/patient/', body: { slotId: 'demo' } })
    assert.equal(calls[0].url, '/api/auth/me')
    assert.equal(calls[0].options.baseURL, '/')
    assert.equal(calls[1].options.baseURL, '/')
    assert.equal(calls[1].options.method, 'POST')
    assert.equal(calls[1].options.headers.get('x-requested-with'), 'Asterwell')
    assert.equal(calls[1].options.credentials, 'same-origin')
    assert.equal(calls[1].options.retry, 0)
    for (const path of ['https://foreign.invalid', '//foreign.invalid', '/\\foreign.invalid']) {
      await assert.rejects(api(path), /application-relative/)
    }
  } finally {
    if (previous === undefined) delete globalThis.$fetch
    else globalThis.$fetch = previous
  }
})