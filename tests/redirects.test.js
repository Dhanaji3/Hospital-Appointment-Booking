import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { safePortalRedirect } from '../packages/ui/app/utils/hospital.js'

describe('safePortalRedirect', () => {
  it('allows only local patient and staff routes and preserves query strings', () => {
    for (const [input, expected] of [
      ['/patient', '/patient/'], ['/staff', '/staff/'], ['/patient/', '/patient/'],
      ['/staff/', '/staff/'], ['/patient/book?doctor=123&date=2026-10-29', '/patient/book?doctor=123&date=2026-10-29'],
      ['/staff/?date=2026-10-29', '/staff/?date=2026-10-29'],
      ['/patient/book#fragment', '/patient/book'], ['/patient/a/../book', '/patient/book'],
    ]) assert.equal(safePortalRedirect(input), expected)
  })

  it('rejects external URLs, lookalike prefixes, traversal, backslashes, and control characters', () => {
    for (const input of [
      undefined, null, 42, [], {}, '', '/', 'patient/', '/doctors/', '/patient-evil/', '/staffing/',
      'https://evil.example.test/patient/', '//evil.example.test/patient/', '///evil.example.test/staff/',
      'javascript:alert(1)', 'data:text/html,hello', '/\\evil.example.test/patient/', '/patient\\evil',
      '/patient/../../outside', '/patient/%2e%2e/%2e%2e/outside', '/staff/../outside',
      '/patient/\nbook', '/patient/\rbook', '/patient/\tbook', '/patient/ book', `/patient/${String.fromCharCode(0)}book`,
    ]) assert.equal(safePortalRedirect(input), '/patient/', `reject ${JSON.stringify(input)}`)
  })

  it('uses the caller-provided fallback on rejection, including staff login flows', () => {
    assert.equal(safePortalRedirect('https://evil.example.test', '/staff/'), '/staff/')
    assert.equal(safePortalRedirect(undefined, '/staff/'), '/staff/')
    assert.equal(safePortalRedirect('/patient/book', '/staff/'), '/patient/book')
    assert.equal(safePortalRedirect('/staff?date=2026-10-29#ignored', '/patient/'), '/staff/?date=2026-10-29')
  })
})