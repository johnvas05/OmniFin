import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { app } from 'electron'
import path from 'path'
import * as schema from '../shared/schema'

const dbPath = path.join(app.getPath('userData'), 'omnifin.db')
const sqlite = new Database(dbPath)

// Concurrent reads during sync + enforce referential integrity
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })
export type DB = typeof db

export function runMigrations(): void {
  migrate(db, {
    migrationsFolder: path.join(app.getAppPath(), 'drizzle'),
  })
}
