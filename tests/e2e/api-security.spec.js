import {
  test, expect, syntheticPatient, mutationHeaders, fillSignIn, waitForAPI, readJSON, expectNoSession,
} from './fixtures.js'

async function expectSafeError(response, status) {
  expect(response.status()).toBe(status)
  expect(response.headers()['content-type']).toMatch(/application\/json\b/i)
  const body = await response.json()
  expect(body !== null && typeof body === 'object' && !Array.isArray(body)).toBe(true)
  const keys = []
  const collectKeys = value => {
    if (!value || typeof value !== 'object') return
    for (const [key, nested] of Object.entries(value)) {
      keys.push(key)
      collectKeys(nested)
    }
  }
  collectKeys(body)
  // Assert booleans so a regression does not dump sensitive bodies into reports.
  expect(keys.some(key => /sql|query|password|hash|token/i.test(key)),
    'API errors must not expose SQL, password hashes, or session token fields.').toBe(false)
  const serialized = JSON.stringify(body)
  expect(/\b(?:SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|PostgresError|password_hash|token_hash)\b|scrypt\$|\$2[aby]\$/i.test(serialized),
    'API errors must not expose SQL statements or credential internals.').toBe(false)
}

test('unauthenticated session and appointment APIs deny access', async ({ request }) => {
  for (const path of ['/api/auth/me', '/api/appointments']) {
    await expectSafeError(await request.get(path), 401)
  }
})

for (const role of ['admin', 'receptionist', 'clinician']) {
  test(`registration rejects an injected ${role} role`, async ({ request }) => {
    const response = await request.post('/api/auth/register', {
      headers: mutationHeaders,
      data: { ...syntheticPatient(), role },
    })
    await expectSafeError(response, 400)
    expect(Boolean(response.headers()['set-cookie']), 'Rejected registration must not create a session.').toBe(false)
    await expectNoSession(request)
  })
}

const rejectedHeaders = [
  ['missing Origin', { 'X-Requested-With': mutationHeaders['X-Requested-With'] }],
  ['foreign Origin', { ...mutationHeaders, Origin: 'https://foreign.invalid' }],
  ['missing X-Requested-With', { Origin: mutationHeaders.Origin }],
  ['incorrect X-Requested-With', { ...mutationHeaders, 'X-Requested-With': 'XMLHttpRequest' }],
  ['application/jsonp content type', { ...mutationHeaders, 'Content-Type': 'application/jsonp' }],
]

for (const [description, headers] of rejectedHeaders) {
  test(`mutations reject ${description}`, async ({ request }) => {
    // Logout has no data side effects in this fresh unauthenticated context.
    // It still must reject invalid CSRF headers, rather than returning success.
    const response = await request.post('/api/auth/logout', { headers, data: {} })
    await expectSafeError(response, 403)
    await expectNoSession(request)
  })
}

test('malformed JSON is rejected with a sanitized 400 error', async ({ request }) => {
  const response = await request.post('/api/auth/login', {
    headers: { ...mutationHeaders, 'Content-Type': 'application/json' },
    data: '{"email":"synthetic-body-marker",',
  })
  await expectSafeError(response, 400)
  expect(JSON.stringify(await response.json()).includes('synthetic-body-marker'),
    'Malformed request bodies must not be echoed.').toBe(false)
  await expectNoSession(request)
})

test('oversized JSON is rejected with a sanitized 413 error', async ({ request }) => {
  const response = await request.post('/api/auth/login', {
    headers: { ...mutationHeaders, 'Content-Type': 'application/json' },
    data: JSON.stringify({ padding: 'x'.repeat(32_768) }),
  })
  await expectSafeError(response, 413)
  await expectNoSession(request)
})

test('a browser simple form cannot mutate an authenticated session', async ({ page }) => {
  const request = page.context().request
  let userId = ''
  try {
    await page.goto('/patient/login')
    const { user } = await fillSignIn(page, 'patient@demo.asterwell.test')
    userId = user.id
    expect(user.role).toBe('patient')
    await expect(page).toHaveURL(url => url.pathname === '/patient/')
    await expect(page.getByRole('heading', { name: /your appointments/i })).toBeVisible()

    // Submit a real native browser form: no fetch, forged Origin, or custom
    // X-Requested-With header. The browser supplies form encoding and Origin.
    await page.evaluate(() => {
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = '/api/auth/logout'
      form.enctype = 'application/x-www-form-urlencoded'
      const button = document.createElement('button')
      button.type = 'submit'
      button.textContent = 'Submit synthetic security form'
      form.append(button)
      document.body.append(form)
    })
    const denied = await waitForAPI(page, '/api/auth/logout', 'POST', () =>
      page.getByRole('button', { name: 'Submit synthetic security form', exact: true }).click())
    expect(denied.request().headers()['origin']).toBe(mutationHeaders.Origin)
    expect(denied.request().headers()['content-type']).toMatch(/^application\/x-www-form-urlencoded\b/i)
    expect(denied.request().headers()['x-requested-with']).toBeUndefined()
    await expectSafeError(denied, 403)
    const session = await readJSON(await request.get('/api/auth/me'))
    expect(session.user.id, 'A rejected form must not log out the authenticated user.').toBe(userId)
  } finally {
    if (userId) {
      const logout = await request.post('/api/auth/logout', { headers: mutationHeaders, data: {} })
      expect.soft(logout.ok(), 'Close the synthetic browser session after the form security check.').toBe(true)
      await expectNoSession(request)
    }
  }
})