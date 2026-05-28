import { desc } from 'drizzle-orm'
import { db } from '../database'
import { supportTickets } from '../../shared/schema/support'
import type { SupportFormInput, SupportTicket } from '../../shared/schema'
import type { SupportService } from './support'

export class DatabaseSupportService implements SupportService {
  async submit(input: SupportFormInput): Promise<void> {
    await db.insert(supportTickets).values({
      category:    input.category ?? 'general',
      subject:     input.subject,
      description: input.description,
    })
  }

  async list(): Promise<SupportTicket[]> {
    return db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt))
  }
}
