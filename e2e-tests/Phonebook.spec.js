const { test, expect } = require('@playwright/test')
const { randomUUID } = require('node:crypto')

let personName

const personForm = page => page.locator('form').nth(1)
const personRow = (page, name) =>
  page.getByRole('listitem').filter({ hasText: name })

const fillPersonForm = async (page, name, number) => {
  const form = personForm(page)
  await form.locator('input').nth(0).fill(name)
  await form.locator('input').nth(1).fill(number)
}

const addPerson = async (page, name, number) => {
  await fillPersonForm(page, name, number)
  const form = personForm(page)
  await form.getByRole('button', { name: 'add' }).click()
}

test.beforeEach(async ({ page }) => {
  personName = `E2E ${randomUUID()}`
  await page.goto('/')
})

test.afterEach(async ({ request }) => {
  const response = await request.get('/api/persons')
  expect(response.ok()).toBeTruthy()

  const persons = await response.json()
  const createdByTest = persons.filter(person => person.name === personName)

  for (const person of createdByTest) {
    const deletion = await request.delete(`/api/persons/${person.id}`)
    expect([204, 404]).toContain(deletion.status())
  }
})

test('shows the phonebook and adds a person', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Phonebook' })).toBeVisible()

  await addPerson(page, personName, '040-12345678')

  await expect(personRow(page, personName)).toContainText('040-12345678')
  await expect(page.getByText(`Added ${personName}`)).toBeVisible()
})

test('filters the phonebook by name', async ({ page }) => {
  await addPerson(page, personName, '040-12345678')
  await page.locator('input').first().fill('no matching person')

  await expect(personRow(page, personName)).toHaveCount(0)

  await page.locator('input').first().fill(personName)
  await expect(personRow(page, personName)).toContainText('040-12345678')
})

test('updates the number when confirming a duplicate name', async ({ page }) => {
  await addPerson(page, personName, '040-12345678')
  await expect(personRow(page, personName)).toContainText('040-12345678')

  const dialogPromise = page.waitForEvent('dialog')
  await fillPersonForm(page, personName, '050-87654321')
  const submitPromise = personForm(page).getByRole('button', { name: 'add' }).click()
  const dialog = await dialogPromise

  expect(dialog.message()).toContain(personName)
  await dialog.accept()
  await submitPromise
  await expect(personRow(page, personName)).toContainText('050-87654321')
  await expect(personRow(page, personName)).not.toContainText('040-12345678')
})

test('keeps the existing number when cancelling a duplicate name', async ({ page }) => {
  await addPerson(page, personName, '040-12345678')
  await expect(personRow(page, personName)).toContainText('040-12345678')

  const dialogPromise = page.waitForEvent('dialog')
  await fillPersonForm(page, personName, '050-87654321')
  const submitPromise = personForm(page).getByRole('button', { name: 'add' }).click()
  const dialog = await dialogPromise

  await dialog.dismiss()
  await submitPromise
  await expect(personRow(page, personName)).toContainText('040-12345678')
  await expect(personRow(page, personName)).not.toContainText('050-87654321')
})

test('shows a validation error for an invalid phone number', async ({ page }) => {
  await addPerson(page, personName, 'invalid')

  await expect(page.locator('.error')).toContainText(/number/i)
  await expect(personRow(page, personName)).toHaveCount(0)
})

test('deletes a person after confirmation', async ({ page }) => {
  await addPerson(page, personName, '040-12345678')

  const dialogPromise = page.waitForEvent('dialog')
  const deletePromise = personRow(page, personName)
    .getByRole('button', { name: 'delete' })
    .click()
  const dialog = await dialogPromise

  expect(dialog.message()).toContain(personName)
  await dialog.accept()
  await deletePromise
  await expect(personRow(page, personName)).toHaveCount(0)
})