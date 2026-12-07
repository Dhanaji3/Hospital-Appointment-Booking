import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { readHospitalBody } from '../apps/public/server/utils/body.js'

function request(headers = {}) {
  const stream = new PassThrough()
  stream.headers = headers
  return { stream, event: { node: { req: stream } } }
}

test('JSON body reader accepts a chunked JSON object', async () => {
  const { stream, event } = request()
  const result = readHospitalBody(event)
  stream.write('{"name":')
  stream.end('"Synthetic"}')
  assert.deepEqual(await result, { name: 'Synthetic' })
  assert.equal(stream.listenerCount('data'), 0)
})

test('JSON body reader rejects declared oversized payloads before buffering', () => {
  const { stream, event } = request({ 'content-length': '20000' })
  assert.throws(() => readHospitalBody(event), error => error.statusCode === 413)
  stream.end()
})

test('JSON body reader bounds actual bytes without trusting Content-Length', async () => {
  const { stream, event } = request({ 'content-length': '1' })
  const result = readHospitalBody(event, 16)
  stream.write('{"value":"')
  stream.write('a'.repeat(20))
  stream.end('"}')
  await assert.rejects(result, error => error.statusCode === 413)
  assert.equal(stream.listenerCount('data'), 0)
})

test('JSON body reader rejects malformed and non-object JSON', async () => {
  for (const payload of ['', '{', 'null', '[]', '"value"', '42']) {
    const { stream, event } = request()
    const result = readHospitalBody(event)
    stream.end(payload)
    await assert.rejects(result, error => error.statusCode === 400)
  }
})

test('JSON body reader rejects aborted and errored input and detaches listeners', async () => {
  for (const signal of ['aborted', 'error']) {
    const { stream, event } = request()
    const result = readHospitalBody(event)
    stream.emit(signal, new Error('test interruption'))
    await assert.rejects(result, error => error.statusCode === 400)
    assert.equal(stream.listenerCount('end'), 0)
    stream.end()
  }
})