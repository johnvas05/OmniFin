import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const supportTickets = sqliteTable('support_tickets', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  category:    text('category', {
    enum: ['general', 'bug', 'platform_request', 'billing', 'other'],
  }).notNull().default('general'),
  subject:     text('subject').notNull(),
  description: text('description').notNull(),
  status:      text('status', {
    enum: ['open', 'in_progress', 'resolved', 'closed'],
  }).notNull().default('open'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const SupportFormInput = z.object({
  category: z
    .enum(['general', 'bug', 'platform_request', 'billing', 'other'])
    .default('general'),
  subject:     z.string().min(1).max(200),
  description: z.string().min(10).max(2000),
})

export type SupportFormInput = z.infer<typeof SupportFormInput>
export type SupportTicket = typeof supportTickets.$inferSelect
