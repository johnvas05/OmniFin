import { defineConfig } from 'drizzle-kit'
import 'dotenv/config'

export default defineConfig({
  schema:  './src/shared/schema/index.ts',
  out:     './drizzle',
  dialect: 'mysql',
  dbCredentials: {
    host:     process.env['DB_HOST']     ?? '127.0.0.1',
    port:     Number(process.env['DB_PORT'] ?? 3310),
    user:     process.env['DB_USER']     ?? '',
    password: process.env['DB_PASS']     ?? '',
    database: process.env['DB_NAME']     ?? '',
  },
})
