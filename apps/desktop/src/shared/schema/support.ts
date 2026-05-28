import { mysqlTable, varchar, text, timestamp, mysqlEnum } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const supportTickets = mysqlTable('support_tickets', {
  id:          varchar('id',      { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:      varchar('user_id', { length: 32 }).notNull().default(''),
  category:    mysqlEnum('category', ['general', 'bug', 'platform_request', 'billing', 'other']).notNull().default('general'),
  subject:     varchar('subject', { length: 255 }).notNull(),
  description: text('description').notNull(),
  status:      mysqlEnum('status',   ['open', 'in_progress', 'resolved', 'closed']).notNull().default('open'),
  createdAt:   timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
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
