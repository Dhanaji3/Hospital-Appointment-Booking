import { randomUUID } from 'node:crypto'
import { test as base, expect } from '@playwright/test'

export const demoPassword = 'DemoCare!2026'
export const mutationHeaders = {
  Origin: 'http://localhost:3000',
  'X-Requested-With': 'Asterwell',
}

export const test = base.extend({
  syntheticDataGuard: [async ({ baseURL }, use) => {
    expect(baseURL, 'Browser tests must use the fixed local public gateway.').toBe('http://localhost:3000')
    expect(
      process.env.E2E_SYNTHETIC_ONLY,
      'Prepare an isolated synthetic database, then set E2E_SYNTHETIC_ONLY=true. Never use real patient data.',
    ).toBe('true')
    expect(process.env.NODE_ENV, 'Do not run browser mutations in production.').not.toBe('production')
    await use(true)
  }, { auto: true }],
})

export { expect }

export function syntheticPatient() {
  const suffix = randomUUID()
  return {
    name: `Synthetic E2E ${suffix.slice(0, 8)}`,
    email: `e2e-${suffix}@demo.asterwell.test`,
    password: demoPassword,
  }
}

export async function readJSON(response) {
  // Avoid dumping response bodies, credentials, or cookies into test reports.
  expect(response.ok(), `Expected successful API response; received HTTP ${response.status()}.`).toBe(true)
  return response.json()
}

export async function waitForAPI(page, path, method, action, matches = () => true) {
  const [response] = await Promise.all([
    page.waitForResponse(response => {
      const url = new URL(response.url())
      return url.origin === 'http://localhost:3000'
        && url.pathname === path
        && response.request().method() === method
        && matches(url)
    }),
    action(),
  ])
  return response
}

export async function fillSignIn(page, email, password = demoPassword) {
  await page.getByLabel(/^email address$/i).fill(email)
  await page.getByLabel(/^password$/i).fill(password)
  const response = await waitForAPI(page, '/api/auth/login', 'POST', () =>
    page.getByRole('button', { name: /sign in securely/i }).click())
  return readJSON(response)
}

export async function expectNoSession(request) {
  const me = await request.get('/api/auth/me')
  if (me.status() === 200) expect((await me.json()).user).toBeNull()
  else expect(me.status()).toBe(401)
  expect((await request.get('/api/appointments')).status()).toBe(401)
}

export async function signOut(page) {
  const response = await waitForAPI(page, '/api/auth/logout', 'POST', () =>
    page.getByRole('button', { name: /^sign out$/i }).click())
  expect(response.ok()).toBe(true)
  await expect(page.getByRole('heading', { name: /signed out/i })).toBeVisible()
  // This request context shares the browser's real cookie jar.
  await expectNoSession(page.context().request)
}

export async function availableVisit(request) {
  const { doctors } = await readJSON(await request.get('/api/doctors'))
  expect(doctors.length, 'Seed the synthetic doctor directory before E2E.').toBeGreaterThan(0)
  // Dates are UTC, matching the portal. Never invent IDs or create staff slots.
  // The bounded search accommodates weekends and a moving synthetic seed clock.
  for (const doctor of doctors.slice(0, 3)) {
    for (let offset = 0; offset < 15; offset++) {
      const date = new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)
      const { slots } = await readJSON(await request.get(
        `/api/doctors/${encodeURIComponent(doctor.id)}/slots`, { params: { date } },
      ))
      const slot = slots.find(item => item.doctorId === doctor.id
        && Date.parse(item.startsAt) > Date.now() + 60_000)
      if (slot) return { doctor, date, slot }
    }
  }
  throw new Error('No future synthetic slot in the next 15 days. Refresh the dedicated E2E seed before running.')
}