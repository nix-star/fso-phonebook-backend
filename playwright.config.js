const { defineConfig } = require('@playwright/test')

require('dotenv').config()

const databaseUri = process.env.E2E_TEST_DATABASE_URI

if (!databaseUri) {
  throw new Error(
    'Set E2E_TEST_DATABASE_URI to a dedicated test database before running E2E tests.'
  )
}

const port = process.env.E2E_PORT || '3002'
const baseURL = `http://127.0.0.1:${port}`

module.exports = defineConfig({
  testDir: './e2e-tests',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm start',
    url: baseURL,
    env: {
      MONGODB_URI: databaseUri,
      PORT: port,
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
