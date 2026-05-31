import { mysqlTable, varchar, timestamp } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const newsPreferences = mysqlTable('news_preferences', {
  id:        varchar('id',      { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:    varchar('user_id', { length: 32 }).notNull().default(''),
  tags:      varchar('tags',    { length: 2048 }).notNull().default('[]'),
  updatedAt: timestamp('updated_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const NewsArticleSchema = z.object({
  id:          z.string(),
  title:       z.string(),
  description: z.string().optional(),
  url:         z.string(),
  publishedAt: z.date(),
  source:      z.string(),
  tags:        z.array(z.string()),
})

export const NewsPreferenceSchema = z.object({
  id:   z.string(),
  tags: z.array(z.string()),
})

export type NewsArticle = z.infer<typeof NewsArticleSchema>
export type NewsPreference = z.infer<typeof NewsPreferenceSchema>
