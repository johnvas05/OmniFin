import { desc } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { supportTickets } from '../../shared/schema/support'
import type { SupportFormInput, SupportTicket } from '../../shared/schema'

export interface SupportService {
  submit(input: SupportFormInput): Promise<void>
  list(): Promise<SupportTicket[]>
}

export class DatabaseSupportService implements SupportService {
  async submit(input: SupportFormInput): Promise<void> {
    await db.insert(supportTickets).values({
      id:          createId(),
      category:    input.category ?? 'general',
      subject:     input.subject,
      description: input.description,
      status:      'open',
    })
  }

  async list(): Promise<SupportTicket[]> {
    return db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt))
  }
}
