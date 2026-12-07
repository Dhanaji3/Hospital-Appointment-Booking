import { randomUUID } from 'node:crypto'
import { test, expect, readJSON, waitForAPI } from './fixtures.js'

test('public doctor search, department filtering, and empty results', async ({ page, request }) => {
  const { doctors } = await readJSON(await request.get('/api/doctors'))
  const { departments } = await readJSON(await request.get('/api/departments'))
  expect(doctors.length, 'Seed the synthetic directory before E2E.').toBeGreaterThan(0)
  const doctor = doctors[0]
  expect(typeof doctor.department).toBe('string')
  const department = departments.find(item => item.name === doctor.department
    || item.id === doctor.department || item.id === doctor.departmentId)
  expect(department, 'The doctor must have a selectable department.').toBeTruthy()

  await page.goto('/doctors')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: /find your kind of care/i })).toBeVisible()
  await expect(main.getByRole('heading', { name: doctor.name, exact: true })).toBeVisible()
  const form = page.getByRole('search', { name: /search doctor directory/i })
  const search = form.getByLabel(/name or specialty/i)
  const submit = form.getByRole('button', { name: /search directory/i })

  await search.fill(doctor.name)
  const searched = await readJSON(await waitForAPI(page, '/api/doctors', 'GET',
    () => submit.click(), url => url.searchParams.get('q') === doctor.name))
  expect(searched.doctors.some(item => item.id === doctor.id)).toBe(true)
  await expect(main.getByRole('article')).toHaveCount(searched.doctors.length)
  await expect(page).toHaveURL(url => url.searchParams.get('q') === doctor.name)
  const profile = main.getByRole('article').filter({
    has: page.getByRole('heading', { name: doctor.name, exact: true }),
  })
  await expect(profile.getByRole('link', { name: /book a visit/i }))
    .toHaveAttribute('href', `/patient/book?doctor=${encodeURIComponent(doctor.id)}`)

  await readJSON(await waitForAPI(page, '/api/doctors', 'GET', () =>
    main.getByRole('button', { name: /^clear filters$/i }).click(),
  url => !url.searchParams.get('q') && !url.searchParams.get('department')))
  const filter = form.getByRole('combobox', { name: /^department$/i })
  await expect(filter.getByRole('option', { name: department.name, exact: true })).toHaveCount(1)
  const filtered = await readJSON(await waitForAPI(page, '/api/doctors', 'GET',
    () => filter.selectOption({ label: department.name }),
    url => url.searchParams.get('department') === department.id))
  expect(filtered.doctors.length).toBeGreaterThan(0)
  expect(filtered.doctors.every(item => item.department === doctor.department)).toBe(true)
  await expect(main.getByRole('article')).toHaveCount(filtered.doctors.length)
  for (const item of filtered.doctors) {
    await expect(main.getByRole('heading', { name: item.name, exact: true })).toBeVisible()
  }

  const missing = `no-synthetic-match-${randomUUID()}`
  await search.fill(missing)
  const empty = await readJSON(await waitForAPI(page, '/api/doctors', 'GET',
    () => submit.click(), url => url.searchParams.get('q') === missing))
  expect(empty.doctors).toEqual([])
  await expect(main.getByRole('heading', { name: /no matching profiles/i })).toBeVisible()
  await expect(main.getByRole('article')).toHaveCount(0)
  await readJSON(await waitForAPI(page, '/api/doctors', 'GET', () =>
    main.getByRole('button', { name: /^show all doctors$/i }).click(),
  url => !url.searchParams.get('q') && !url.searchParams.get('department')))
  await expect(main.getByRole('heading', { name: doctor.name, exact: true })).toBeVisible()
})