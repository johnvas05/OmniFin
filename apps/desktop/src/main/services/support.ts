import type { SupportFormInput, SupportTicket } from '../../shared/schema'

export interface SupportService {
  submit(input: SupportFormInput): Promise<void>
  list(): Promise<SupportTicket[]>
}

export class MockSupportService implements SupportService {
  private tickets: SupportTicket[] = []

  async submit(input: SupportFormInput): Promise<void> {
    console.log('[Support] Ticket submitted:', input.category, '-', input.subject)
    this.tickets.push({
      id:          Math.random().toString(36).slice(2),
      category:    input.category ?? 'general',
      subject:     input.subject,
      description: input.description,
      status:      'open',
      createdAt:   new Date(),
    })
  }

  async list(): Promise<SupportTicket[]> {
    return [...this.tickets].reverse()
  }
}
