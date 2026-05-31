import { mysqlTable, varchar, text, timestamp, mysqlEnum } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'

export const exportHistory = mysqlTable('export_history', {
  id:        varchar('id',        { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:    varchar('user_id',   { length: 32 }).notNull().default(''),
  format:    mysqlEnum('format',  ['pdf', 'csv']).notNull(),
  preset:    varchar('preset',    { length: 50 }).notNull().default('custom'),
  sections:  text('sections').notNull(),     // JSON string[]
  period:    varchar('period',    { length: 10 }).notNull(),
  filePath:  varchar('file_path', { length: 500 }).notNull(),
  checksum:  varchar('checksum',  { length: 64 }),
  warnings:  text('warnings'),               // JSON string[] or null
  createdAt: timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export type ExportHistoryRecord = typeof exportHistory.$inferSelect
