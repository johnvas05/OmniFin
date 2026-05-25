import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const newsPreferences = sqliteTable('news_preferences', {
  id:        text('id').primaryKey().$defaultFn(() => createId()),
  tags:      text('tags').notNull().default('[]'), // JSON-serialised string[]
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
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
