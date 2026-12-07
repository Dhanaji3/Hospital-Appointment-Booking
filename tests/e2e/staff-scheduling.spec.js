import {
  test, expect, readJSON, fillSignIn, waitForAPI, signOut, mutationHeaders,
} from './fixtures.js'

const futureDate = days => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
const timeLabel = value => new Intl.DateTimeFormat('en', {
  timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: true,
}).format(new Date(value))

test('staff creates, inspects, and deletes future availability before signing out', async ({ page }) => {
  const request = page.context().request
  const date = futureDate(20) // The synthetic seed stops at day 14.
  const startsAt = `${date}T09:00:00.000Z`
  const endsAt = `${date}T09:30:00.000Z`
  const { doctors } = await readJSON(await request.get('/api/doctors'))
  expect(doctors.length, 'Seed the disposable synthetic doctor directory before E2E.').toBeGreaterThan(0)
  const doctor = doctors[0]
  let slotId = ''
  let deleted = false
  let staffId = ''

  try {
    await page.goto('/staff/login')
    const { user } = await fillSignIn(page, 'staff@demo.asterwell.test')
    staffId = user.id
    expect(user.role).toBe('receptionist')
    await expect(page).toHaveURL(url => url.pathname === '/staff/')
    const workspace = page.getByRole('region', { name: 'Staff portal', exact: true })
    const filters = workspace.getByRole('region', { name: 'Schedule filters', exact: true })
    await expect(filters.getByRole('combobox', { name: /^doctor$/i })).toBeEnabled()

    await readJSON(await waitForAPI(page, '/api/staff/schedule', 'GET', () =>
      filters.getByLabel(/^schedule date \(UTC\)$/i).fill(date),
    url => url.searchParams.get('date') === date))
    const initial = await readJSON(await waitForAPI(page, '/api/staff/schedule', 'GET', () =>
      filters.getByRole('combobox', { name: /^doctor$/i }).selectOption(doctor.id),
    url => url.searchParams.get('date') === date && url.searchParams.get('doctorId') === doctor.id))
    expect(initial.slots, 'Day 20 must be empty in the isolated synthetic seed.').toEqual([])
    await expect(workspace.getByRole('heading', { name: /a little room in the day/i })).toBeVisible()

    const availability = workspace.getByRole('complementary', { name: 'Add availability', exact: true })
    await availability.getByRole('combobox', { name: /^doctor$/i }).selectOption(doctor.id)
    await availability.getByLabel(/^slot date \(UTC\)$/i).fill(date)
    await availability.getByLabel(/^start time \(UTC\)$/i).fill('09:00')
    await availability.getByLabel(/^end time \(UTC\)$/i).fill('09:30')
    const creation = await waitForAPI(page, '/api/staff/slots', 'POST', () =>
      availability.getByRole('button', { name: /^create slot/i }).click())
    const { slot } = await readJSON(creation)
    slotId = slot.id // Record ownership before further assertions, for failure cleanup.
    expect(creation.status()).toBe(201)
    expect(typeof slotId).toBe('string')
    expect(slot).toMatchObject({ doctorId: doctor.id, startsAt, endsAt, appointmentId: null })
    expect(creation.request().postDataJSON()).toEqual({ doctorId: doctor.id, startsAt, endsAt })
    await expect(workspace.getByRole('status').filter({ hasText: /availability created/i })).toBeVisible()

    const inspect = await readJSON(await waitForAPI(page, '/api/staff/schedule', 'GET', () =>
      filters.getByRole('button', { name: /^refresh schedule$/i }).click(),
    url => url.searchParams.get('date') === date && url.searchParams.get('doctorId') === doctor.id))
    expect(inspect.slots).toHaveLength(1)
    expect(inspect.slots[0]).toMatchObject({ id: slotId, doctorId: doctor.id, startsAt, endsAt })
    const row = workspace.getByRole('row').filter({
      has: page.locator(`time[datetime="${startsAt}"]`),
    })
    await expect(row).toHaveCount(1)
    await expect(row.getByRole('cell').first()).toContainText(timeLabel(startsAt))
    await expect(row.getByRole('cell').first()).toContainText(timeLabel(endsAt))
    await expect(row.getByText(doctor.name, { exact: true })).toBeVisible()
    await expect(row.getByText('Unbooked', { exact: true })).toBeVisible()

    await row.getByRole('button', { name: /^delete slot/i }).click()
    const confirmation = row.getByRole('group', { name: 'Confirm slot deletion', exact: true })
    await expect(confirmation).toBeVisible()
    await expect(confirmation.getByRole('button', { name: /^keep slot$/i })).toBeVisible()
    const removal = await waitForAPI(page, `/api/staff/slots/${encodeURIComponent(slotId)}`, 'DELETE', () =>
      confirmation.getByRole('button', { name: /^yes, delete$/i }).click())
    expect(removal.ok()).toBe(true)
    deleted = true
    await expect(workspace.getByRole('status').filter({ hasText: /unbooked slot has been removed/i })).toBeVisible()
    await expect(row).toHaveCount(0)
    const persisted = await readJSON(await request.get('/api/staff/schedule', {
      params: { date, doctorId: doctor.id },
    }))
    expect(persisted.slots.some(item => item.id === slotId)).toBe(false)
    await signOut(page)
    await expect(workspace.getByRole('table')).toHaveCount(0)
  } finally {
    if (slotId && !deleted) {
      // The fixture guard permits only the local, disposable synthetic database.
      // Never delete a seeded slot or authenticate a new cleanup session.
      const session = await request.get('/api/auth/me')
      const current = session.ok() ? (await session.json()).user : null
      const authenticated = current?.id === staffId && current?.role === 'receptionist'
      expect.soft(authenticated, 'Cleanup requires the original authenticated synthetic staff session.').toBe(true)
      if (authenticated) {
        const cleanup = await request.delete(`/api/staff/slots/${encodeURIComponent(slotId)}`, {
          headers: mutationHeaders,
        })
        expect.soft(cleanup.ok(), 'Cleanup failed: reset the disposable synthetic E2E database before rerunning.').toBe(true)
      }
    }
  }
})

test('clinician UI is locked to the linked doctor and the API denies another doctor', async ({ page }) => {
  const request = page.context().request
  const { doctors } = await readJSON(await request.get('/api/doctors'))
  await page.goto('/staff/login')
  const { user } = await fillSignIn(page, 'clinician@demo.asterwell.test')
  expect(user.role).toBe('clinician')
  const ownDoctor = doctors.find(doctor => doctor.id === user.doctorId)
  const otherDoctor = doctors.find(doctor => doctor.id !== user.doctorId)
  expect(ownDoctor, 'Seed a linked synthetic clinician doctor.').toBeTruthy()
  expect(otherDoctor, 'Seed a second synthetic doctor to test isolation.').toBeTruthy()
  await expect(page).toHaveURL(url => url.pathname === '/staff/')
  const workspace = page.getByRole('region', { name: 'Staff portal', exact: true })
  const filters = workspace.getByRole('region', { name: 'Schedule filters', exact: true })
  const availability = workspace.getByRole('complementary', { name: 'Add availability', exact: true })
  for (const section of [filters, availability]) {
    const doctorSelect = section.getByRole('combobox', { name: /^doctor$/i })
    await expect(doctorSelect).toBeDisabled()
    await expect(doctorSelect).toHaveValue(ownDoctor.id)
    await expect(doctorSelect.getByRole('option', { name: 'All doctors', exact: true })).toHaveCount(0)
    const options = await doctorSelect.locator('option').evaluateAll(options =>
      options.map(option => ({ value: option.value, disabled: option.disabled })))
    expect(options.filter(option => option.value && !option.disabled).map(option => option.value)).toEqual([ownDoctor.id])
  }
  await expect(filters).toContainText(/only the doctor profile linked to your clinician account/i)

  const date = futureDate(1)
  const own = await readJSON(await waitForAPI(page, '/api/staff/schedule', 'GET', () =>
    filters.getByLabel(/^schedule date \(UTC\)$/i).fill(date),
  url => url.searchParams.get('date') === date && url.searchParams.get('doctorId') === ownDoctor.id))
  expect(own.slots.length, 'The synthetic clinician must have seeded availability tomorrow.').toBeGreaterThan(0)
  expect(own.slots.every(slot => slot.doctorId === ownDoctor.id)).toBe(true)
  const rows = workspace.getByRole('table').locator('tbody tr')
  await expect(rows).toHaveCount(own.slots.length)
  for (const row of await rows.all()) {
    await expect(row.getByRole('cell').nth(1)).toHaveText(ownDoctor.name)
  }
  const implicit = await readJSON(await request.get('/api/staff/schedule', { params: { date } }))
  expect(implicit.slots.length).toBeGreaterThan(0)
  expect(implicit.slots.every(slot => slot.doctorId === ownDoctor.id)).toBe(true)
  const denied = await request.get('/api/staff/schedule', { params: { date, doctorId: otherDoctor.id } })
  expect(denied.status()).toBe(403)
  const error = await denied.json()
  expect(/"(?:slots|patientName|appointmentId|passwordHash|token)"\s*:/i.test(JSON.stringify(error))).toBe(false)
  await signOut(page)
})