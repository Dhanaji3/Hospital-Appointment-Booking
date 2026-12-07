import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  hashPassword, verifyPassword, generateSessionToken, hashToken, rateLimitKey,
  checkMutation, validateRuntime,
} from '../packages/database/security.js'

describe('password and token security', () => {
  it('salts scrypt hashes and verifies the exact password', async () => {
    const password = 'SyntheticPassword!2026'
    const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)])
    assert.match(first, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/)
    assert.notEqual(first, second)
    assert.equal(first.includes(password), false)
    assert.equal(await verifyPassword(password, first), true)
    assert.equal(await verifyPassword(`${password}!`, first), false)
    assert.equal(await verifyPassword(password.toLowerCase(), first), false)
  })

  it('rejects tampered digests, salts, algorithms, and malformed encodings', async () => {
    const password = 'SyntheticPassword!2026'
    const encoded = await hashPassword(password)
    const [algorithm, salt, digest] = encoded.split('$')
    const flip = value => `${value[0] === 'a' ? 'b' : 'a'}${value.slice(1)}`
    const malformed = [undefined, null, '', 'plaintext', 'scrypt', 'scrypt$$',
      encoded.replace(algorithm, 'sha256'), `scrypt$${flip(salt)}$${digest}`,
      `scrypt$${salt}$${flip(digest)}`, `scrypt$${salt.slice(1)}$${digest}`,
      `scrypt$${salt}$${digest.slice(1)}`, `scrypt$${'z'.repeat(32)}$${digest}`]
    for (const value of malformed) assert.equal(await verifyPassword(password, value), false)
  })

  it('rejects appended components in a password hash (tamper regression)', async () => {
    const password = 'SyntheticPassword!2026'
    const encoded = await hashPassword(password)
    assert.equal(await verifyPassword(password, `${encoded}$unexpected`), false)
  })

  it('generates opaque random tokens and deterministic one-way token hashes', () => {
    const tokens = Array.from({ length: 64 }, () => generateSessionToken())
    assert.equal(new Set(tokens).size, tokens.length)
    for (const token of tokens) {
      assert.match(token, /^[a-f0-9]{64}$/)
      const digest = hashToken(token)
      assert.match(digest, /^[a-f0-9]{64}$/)
      assert.notEqual(digest, token)
      assert.equal(digest, hashToken(token))
      assert.notEqual(digest, hashToken(`${token}a`))
    }
  })

  it('keys auth limits with an HMAC rather than raw identifying values', () => {
    const identity = 'synthetic@example.test|192.0.2.1'
    const key = rateLimitKey('synthetic-test-secret-a', identity)
    assert.match(key, /^[a-f0-9]{64}$/)
    assert.equal(key.includes(identity), false)
    assert.equal(key, rateLimitKey('synthetic-test-secret-a', identity))
    assert.notEqual(key, rateLimitKey('synthetic-test-secret-b', identity))
    assert.notEqual(key, rateLimitKey('synthetic-test-secret-a', `${identity}0`))
  })
})

describe('CSRF mutation policy', () => {
  const trusted = {
    origin: 'https://care.example.test', siteUrl: 'https://care.example.test/patient/',
    requestedWith: 'Asterwell', contentType: 'application/json; charset=utf-8', method: 'POST',
  }

  it('allows same-origin JSON mutations and bodyless DELETE', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(checkMutation({ ...trusted, method }), true)
    assert.equal(checkMutation({ ...trusted, contentType: 'APPLICATION/JSON' }), true)
    assert.equal(checkMutation({ ...trusted, method: 'DELETE', contentType: undefined }), true)
    for (const method of ['GET', 'HEAD', 'OPTIONS']) assert.equal(checkMutation({ method }), true)
  })

  it('denies foreign, missing, opaque, or malformed origins and missing request markers', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      for (const origin of [undefined, '', 'null', 'https://evil.example.test', 'http://care.example.test',
        'https://care.example.test.evil.test', 'https://care.example.test:444', 'https://care.example.test@evil.test']) {
        assert.equal(checkMutation({ ...trusted, method, origin }), false)
      }
      for (const requestedWith of [undefined, '', 'XMLHttpRequest', 'asterwell']) {
        assert.equal(checkMutation({ ...trusted, method, requestedWith }), false)
      }
      for (const siteUrl of [undefined, '', 'not-a-url']) assert.equal(checkMutation({ ...trusted, method, siteUrl }), false)
    }
  })

  it('rejects browser-simple form content types and absent content types', () => {
    for (const method of ['POST', 'PUT', 'PATCH']) {
      for (const contentType of [undefined, '', 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
        assert.equal(checkMutation({ ...trusted, method, contentType }), false)
      }
    }
  })

  it('rejects media types that merely start with application/json (CSRF regression)', () => {
    for (const contentType of ['application/jsonp', 'application/json-evil', 'application/json, text/plain']) {
      assert.equal(checkMutation({ ...trusted, contentType }), false, contentType)
    }
  })
})

describe('production runtime validation fails closed', () => {
  // Deliberately synthetic: never load .env or actual deployment secrets.
  const production = {
    production: true, databaseUrl: 'postgresql://test:test@localhost/synthetic',
    sessionSecret: 'S7mP9qR4vK2xN8bF5wC1jH6dL0zA3tY9uG4eV8sQ2kM=',
    demoMode: false, siteUrl: 'https://care.example.test',
  }

  it('allows explicit development and a complete production configuration', () => {
    assert.doesNotThrow(() => validateRuntime({ production: false }))
    assert.doesNotThrow(() => validateRuntime(production))
    assert.doesNotThrow(() => validateRuntime({ ...production, demoMode: 'false' }))
  })

  it('requires a database, disabled demos, a non-placeholder secret, and HTTPS', () => {
    for (const databaseUrl of [undefined, '']) assert.throws(() => validateRuntime({ ...production, databaseUrl }), /DATABASE_URL/)
    for (const demoMode of [true, 'true']) assert.throws(() => validateRuntime({ ...production, demoMode }), /Demo mode/)
    for (const sessionSecret of [undefined, null, 123, '', 'x'.repeat(42),
      `replace${'x'.repeat(50)}`, `EXAMPLE${'x'.repeat(50)}`, `change-me${'x'.repeat(50)}`]) {
      assert.throws(() => validateRuntime({ ...production, sessionSecret }), /NUXT_SESSION_SECRET/)
    }
    for (const siteUrl of [undefined, '', 'http://care.example.test', '//care.example.test', 'javascript:alert(1)']) {
      assert.throws(() => validateRuntime({ ...production, siteUrl }), /NUXT_SITE_URL/)
    }
  })

  it('rejects malformed HTTPS URLs, not just a non-HTTPS prefix (config regression)', () => {
    for (const siteUrl of ['https://', 'https://[invalid', 'https://care.example.test:invalid']) {
      assert.throws(() => validateRuntime({ ...production, siteUrl }), undefined, siteUrl)
    }
  })
})