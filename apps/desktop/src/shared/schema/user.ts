import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const users = sqliteTable('users', {
  id:        text('id').primaryKey().$defaultFn(() => createId()),
  name:      text('name').notNull(),
  email:     text('email').notNull().unique(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const userPreferences = sqliteTable('user_preferences', {
  id:       text('id').primaryKey().$defaultFn(() => createId()),
  userId:   text('user_id').notNull().references(() => users.id),
  theme:    text('theme').notNull().default('dark'),
  language: text('language').notNull().default('en'),
  currency: text('currency').notNull().default('EUR'),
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
