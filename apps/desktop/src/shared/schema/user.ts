import { mysqlTable, varchar, timestamp } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const users = mysqlTable('users', {
  id:        varchar('id',    { length: 32 }).primaryKey().$defaultFn(() => createId()),
  name:      varchar('name',  { length: 255 }).notNull(),
  email:     varchar('email', { length: 255 }).notNull().unique(),
  createdAt: timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const userPreferences = mysqlTable('user_preferences', {
  id:       varchar('id',        { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:   varchar('user_id',   { length: 32 }).notNull().references(() => users.id),
  theme:    varchar('theme',     { length: 16 }).notNull().default('dark'),
  language: varchar('language',  { length: 16 }).notNull().default('en'),
  currency: varchar('currency',  { length: 3 }).notNull().default('EUR'),
})

export const UserSchema = z.object({
  id:        z.string(),
  name:      z.string().min(1),
  email:     z.string().email(),
  createdAt: z.date(),
})

export const UpdateUserPreferencesInput = z.object({
  theme:    z.enum(['dark', 'light']).optional(),
  language: z.string().optional(),
  currency: z.string().optional(),
})

export type User = z.infer<typeof UserSchema>
export type UserPreferences = typeof userPreferences.$inferSelect
export type UpdateUserPreferencesInput = z.infer<typeof UpdateUserPreferencesInput>
