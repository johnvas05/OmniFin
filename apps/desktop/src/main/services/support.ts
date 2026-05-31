import { desc, eq } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { supportTickets } from '../../shared/schema/support'
import type { SupportFormInput, SupportTicket } from '../../shared/schema'
import type { AuthService } from './auth'

export interface SupportService {
  submit(input: SupportFormInput): Promise<void>
  list(): Promise<SupportTicket[]>
}

export class DatabaseSupportService implements SupportService {
  constructor(private authService: AuthService) {}

  async submit(input: SupportFormInput): Promise<void> {
    const userId = this.authService.requireUserId()
    await db.insert(supportTickets).values({
      id:          createId(),
      userId,
      category:    input.category ?? 'general',
      subject:     input.subject,
      description: input.description,
      status:      'open',
    })
  }

  async list(): Promise<SupportTicket[]> {
    const userId = this.authService.requireUserId()
    return db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.createdAt))
  }
}
