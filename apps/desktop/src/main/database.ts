import mysql from 'mysql2/promise'
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'
import { app } from 'electron'
import path from 'path'
import * as schema from '../shared/schema'

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(
      `Missing required env var ${name}. Copy apps/desktop/.env.example to apps/desktop/.env and fill in the database credentials.`,
    )
  }
  return value
}

const dbConfig = {
  host:     process.env['DB_HOST'] ?? '127.0.0.1',
  port:     Number(process.env['DB_PORT'] ?? 3310),
  user:     requireEnv('DB_USER'),
  password: requireEnv('DB_PASS'),
  database: requireEnv('DB_NAME'),
}

const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit:    8,
  // mysql2 converts JS Date <-> TIMESTAMP/DATETIME automatically
  dateStrings:        false,
})

export const db: MySql2Database<typeof schema> = drizzle(pool, { schema, mode: 'default' })
export type DB = typeof db

// Block until MariaDB accepts a connection — the Docker container often boots
// after the Electron main process. Retry for ~30s before giving up.
export async function waitForDatabase(maxAttempts = 30, intervalMs = 1_000): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const conn = await pool.getConnection()
      await conn.ping()
      conn.release()
      return
    } catch (err) {
      if (attempt === maxAttempts) {
        throw new Error(
          `Could not reach MariaDB at ${dbConfig.host}:${dbConfig.port} after ${maxAttempts} attempts. ` +
          `Is the container running? Try: docker compose up -d  (original error: ${(err as Error).message})`,
        )
      }
      await new Promise((r) => setTimeout(r, intervalMs))
    }
  }
}

export async function runMigrations(): Promise<void> {
  await migrate(db, {
    migrationsFolder: path.join(app.getAppPath(), 'drizzle'),
  })
}
