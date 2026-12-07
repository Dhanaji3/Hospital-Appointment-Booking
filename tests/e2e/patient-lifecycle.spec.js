import {
  test, expect, syntheticPatient, readJSON, waitForAPI, fillSignIn,
  signOut, availableVisit, mutationHeaders,
} from './fixtures.js'

function slotLabel(slot) {
  const time = new Intl.DateTimeFormat('en', {
    timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: true,
  })
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Label markup may join inline text nodes with or without whitespace.
  return new RegExp(`${escape(time.format(new Date(slot.startsAt)))}\\s*to\\s*${escape(time.format(new Date(slot.endsAt)))}\\s*UTC`, 'i')
}

test('patient registers, signs in, books a doctor, cancels, and signs out', async ({ page }) => {
  const patient = syntheticPatient()
  const request = page.context().request
  let appointmentId = ''
  let cancelled = false

  try {
    await page.goto('/patient/register')
    await page.getByLabel(/^full name$/i).fill(patient.name)
    await page.getByLabel(/^email address$/i).fill(patient.email)
    await page.getByLabel(/^password$/i).fill(patient.password)
    const registration = await readJSON(await waitForAPI(page, '/api/auth/register', 'POST', () =>
      page.getByRole('button', { name: /create patient account/i }).click()))
    expect(registration.user.role).toBe('patient')
    await expect(page).toHaveURL(url => url.pathname === '/patient/')
    await expect(page.getByRole('heading', { name: /your appointments/i })).toBeVisible()
    await expect(page.getByRole('main')).toContainText(patient.name)

    // Registration creates a session; explicitly exercise logout and password login.
    await signOut(page)
    await page.goto('/patient/login')
    const login = await fillSignIn(page, patient.email, patient.password)
    expect(login.user.id).toBe(registration.user.id)
    await expect(page).toHaveURL(url => url.pathname === '/patient/')
    await expect(page.getByRole('heading', { name: /your appointments/i })).toBeVisible()

    const { doctor, date, slot } = await availableVisit(request)
    // Enter via the real public-to-patient link, not an internal upstream port.
    await page.goto('/doctors')
    const profile = page.getByRole('main').getByRole('article').filter({
      has: page.getByRole('heading', { name: doctor.name, exact: true }),
    })
    await profile.getByRole('link', { name: /book a visit/i }).click()
    await expect(page).toHaveURL(url => url.pathname === '/patient/book'
      && url.searchParams.get('doctor') === doctor.id)
    await expect(page.getByRole('combobox', { name: /choose your doctor/i })).toHaveValue(doctor.id)
    await page.getByLabel(/appointment date.*UTC/i).fill(date)
    const time = page.getByRole('group', { name: /available times.*UTC/i })
      .getByRole('radio', { name: slotLabel(slot) })
    // Wait for this date's response, not an identically-labelled time on today.
    await expect(time).toHaveValue(slot.id)
    await time.check()

    const bookingResponse = await waitForAPI(page, '/api/appointments', 'POST', () =>
      page.getByRole('button', { name: /confirm appointment/i }).click())
    const { appointment } = await readJSON(bookingResponse)
    appointmentId = appointment.id
    expect(typeof appointmentId).toBe('string')
    expect(bookingResponse.request().postDataJSON()).toEqual({ slotId: slot.id })
    await expect(page.getByRole('heading', { name: /you.*all booked/i })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: /appointment is confirmed/i })).toBeVisible()

    const listed = await readJSON(await waitForAPI(page, '/api/appointments', 'GET', () =>
      page.getByRole('link', { name: /view my appointments/i }).click()))
    expect(listed.appointments.some(item => item.id === appointmentId && item.status === 'confirmed')).toBe(true)
    const appointments = page.getByRole('region', { name: 'Your appointments', exact: true })
    const visit = appointments.getByRole('article').filter({
      has: page.getByRole('heading', { name: doctor.name, exact: true }),
    })
    await expect(visit.getByText('Confirmed', { exact: true })).toBeVisible()
    await visit.getByRole('button', { name: /^cancel appointment/i }).click()
    const confirmation = visit.getByRole('group', { name: /confirm appointment cancellation/i })
    const cancelResponse = await waitForAPI(page,
      `/api/appointments/${encodeURIComponent(appointmentId)}/cancel`, 'POST', () =>
        confirmation.getByRole('button', { name: /yes, cancel visit/i }).click())
    expect(cancelResponse.ok()).toBe(true)
    cancelled = true
    expect(cancelResponse.request().postDataJSON()).toEqual({})
    await expect(page.getByRole('status').filter({ hasText: /appointment has been cancelled/i })).toBeVisible()
    await expect(visit).toHaveCount(0)
    await appointments.getByRole('combobox', { name: /show appointments/i }).selectOption('history')
    await expect(visit.getByText('Cancelled', { exact: true })).toBeVisible()
    await expect(visit.getByRole('button', { name: /^cancel appointment/i })).toHaveCount(0)
    const persisted = await readJSON(await request.get('/api/appointments'))
    expect(persisted.appointments.find(item => item.id === appointmentId)?.status).toBe('cancelled')

    await signOut(page)
    await page.reload()
    await expect(page.getByRole('link', { name: /^sign in to continue$/i })).toBeVisible()
    await expect(page.getByRole('main').getByRole('article')).toHaveCount(0)
    await expect(page.getByRole('main')).not.toContainText(patient.name)
  } finally {
    if (appointmentId && !cancelled) {
      // Best-effort cleanup uses the same browser session and the real CSRF
      // contract; only the appointment created by this scenario is touched.
      const cleanup = await request.post(
        `/api/appointments/${encodeURIComponent(appointmentId)}/cancel`,
        { headers: mutationHeaders, data: {} },
      )
      expect.soft(cleanup.ok(), 'Cleanup failed: reset the disposable synthetic E2E database before rerunning.').toBe(true)
    }
  }
})