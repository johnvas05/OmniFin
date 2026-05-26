import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { supportTickets } from '../../shared/schema/support'
import type { SupportFormInput } from '../../shared/schema'

export interface SupportService {
  submit(input: SupportFormInput): Promise<void>
}

export class DatabaseSupportService implements SupportService {
  async submit(input: SupportFormInput): Promise<void> {
    await db.insert(supportTickets).values({
      id:          createId(),
      category:    input.category,
      subject:     input.subject,
      description: input.description,
      status:      'open',
    })
  }
}
