import { defineConfig } from 'vitest/config'

try {
  process.loadEnvFile('.env')
} catch {
  // Sem api/.env, valem as variáveis do terminal.
}

export default defineConfig({
  test: {
    include: ['test/integration/**/*.test.ts'],
    fileParallelism: false,
    env: {
      DATABASE_URL: process.env.DATABASE_URL_TEST || '',
    },
  },
})
