import { test, expect, fillSignIn, waitForAPI, expectNoSession } from './fixtures.js'

test('a patient cannot enter the staff workspace or receive schedule data', async ({ page }) => {
  const staffRequests = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/staff/')) staffRequests.push(request.url())
  })

  await page.goto('/staff/login')
  const { user } = await fillSignIn(page, 'patient@demo.asterwell.test')
  expect(user.role).toBe('patient')
  await expect(page.getByRole('heading', { name: /this account cannot access this portal/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /continue to the schedule/i })).toHaveCount(0)

  // Direct navigation must be denied too, not just the sign-in form.
  await page.goto('/staff/')
  const workspace = page.getByRole('region', { name: 'Staff portal', exact: true })
  await expect(workspace.getByRole('heading', { name: /this account belongs in another portal/i })).toBeVisible()
  await expect(workspace.getByText(/no schedule data has been loaded/i)).toBeVisible()
  await expect(workspace.getByRole('navigation', { name: /staff navigation/i })).toHaveCount(0)
  await expect(workspace.getByRole('table')).toHaveCount(0)
  await expect(workspace.getByRole('button', { name: /create slot|add slot|delete slot|remove slot/i })).toHaveCount(0)
  expect(staffRequests, 'Wrong-role UI must not fetch protected staff resources.').toEqual([])

  // The API is the security boundary, regardless of what the UI hides.
  const denied = await page.context().request.get('/api/staff/schedule', {
    params: { date: new Date().toISOString().slice(0, 10) },
  })
  expect(denied.status()).toBe(403)
  const error = await denied.json()
  expect(JSON.stringify(error)).not.toMatch(/"(?:slots|patientName|appointmentId)"\s*:/)

  const logout = await waitForAPI(page, '/api/auth/logout', 'POST', () =>
    workspace.getByRole('button', { name: /^sign out$/i }).click())
  expect(logout.ok()).toBe(true)
  await expectNoSession(page.context().request)
})