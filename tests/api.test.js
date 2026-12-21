const assert = require('node:assert/strict')
const { once } = require('node:events')
const { test } = require('node:test')
const createApp = require('../index')

const createPersonModel = (overrides = {}) => {
  class Person {
    constructor(attributes) {
      Object.assign(this, attributes)
    }

    save() {
      return Promise.resolve(this)
    }
  }

  Object.assign(Person, {
    countDocuments: async () => 0,
    find: async () => [],
    findById: async () => null,
    findByIdAndDelete: async () => null,
    findByIdAndUpdate: async () => null,
  }, overrides)

  return Person
}

const startApp = async (Person, context) => {
  const server = createApp(Person).listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  }))

  const { port } = server.address()
  return `http://127.0.0.1:${port}`
}

test('GET /info returns the number of people and a timestamp', async context => {
  const app = await startApp(createPersonModel({
    countDocuments: async () => 4,
  }), context)

  const response = await fetch(`${app}/info`)
  const body = await response.text()

  assert.equal(response.status, 200)
  assert.match(body, /Phonebook has info for 4 people/)
  assert.match(body, /<p>[^<]+<\/p>$/)
})

test('GET /api/persons returns the list of people', async context => {
  const people = [
    { id: 'person-1', name: 'Ada Lovelace', number: '040-12345678' },
  ]
  const app = await startApp(createPersonModel({
    find: async () => people,
  }), context)

  const response = await fetch(`${app}/api/persons`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), people)
})

test('GET /api/persons forwards database errors to the error handler', async context => {
  const app = await startApp(createPersonModel({
    find: async () => {
      throw new Error('database unavailable')
    },
  }), context)

  const response = await fetch(`${app}/api/persons`)

  assert.equal(response.status, 500)
})

test('GET /api/persons/:id returns a person and handles malformed IDs', async context => {
  const person = { id: 'person-1', name: 'Ada Lovelace', number: '040-12345678' }
  const app = await startApp(createPersonModel({
    findById: async id => {
      if (id === 'malformed') {
        const error = new Error('Cast to ObjectId failed')
        error.name = 'CastError'
        throw error
      }

      return person
    },
  }), context)

  const success = await fetch(`${app}/api/persons/person-1`)
  assert.equal(success.status, 200)
  assert.deepEqual(await success.json(), person)

  const malformed = await fetch(`${app}/api/persons/malformed`)
  assert.equal(malformed.status, 400)
  assert.deepEqual(await malformed.json(), { error: 'malformatted id' })
})

test('DELETE /api/persons/:id returns 204 when deleted and 404 when missing', async context => {
  const app = await startApp(createPersonModel({
    findByIdAndDelete: async id => id === 'existing' ? { id } : null,
  }), context)

  const deleted = await fetch(`${app}/api/persons/existing`, { method: 'DELETE' })
  const missing = await fetch(`${app}/api/persons/missing`, { method: 'DELETE' })

  assert.equal(deleted.status, 204)
  assert.equal(missing.status, 404)
})

test('POST /api/persons creates a person', async context => {
  const app = await startApp(createPersonModel(), context)

  const response = await fetch(`${app}/api/persons`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', number: '040-12345678' }),
  })

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    name: 'Ada Lovelace',
    number: '040-12345678',
  })
})

test('POST /api/persons returns 400 for model validation errors', async context => {
  const Person = createPersonModel()
  Person.prototype.save = async () => {
    const error = new Error('Name is required')
    error.name = 'ValidationError'
    throw error
  }
  const app = await startApp(Person, context)

  const response = await fetch(`${app}/api/persons`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ number: '040-12345678' }),
  })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'Name is required' })
})

test('PUT /api/persons/:id updates a person with validators enabled', async context => {
  const updatedPerson = {
    id: 'person-1',
    name: 'Ada Lovelace',
    number: '050-87654321',
  }
  let updateArguments
  const app = await startApp(createPersonModel({
    findByIdAndUpdate: async (...args) => {
      updateArguments = args
      return updatedPerson
    },
  }), context)
  const update = { name: 'Ada Lovelace', number: '050-87654321' }

  const response = await fetch(`${app}/api/persons/person-1`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update),
  })

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), updatedPerson)
  assert.deepEqual(updateArguments, [
    'person-1',
    update,
    { new: true, runValidators: true },
  ])
})

test('PUT /api/persons/:id returns 404 when the person does not exist', async context => {
  const app = await startApp(createPersonModel(), context)

  const response = await fetch(`${app}/api/persons/missing`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', number: '040-12345678' }),
  })

  assert.equal(response.status, 404)
})
