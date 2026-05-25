import type { SupportFormInput } from '../../shared/schema'

export interface SupportService {
  submit(input: SupportFormInput): Promise<void>
}

export class MockSupportService implements SupportService {
  async submit(input: SupportFormInput): Promise<void> {
    console.log('[Support] Ticket submitted:', input.category, '-', input.subject)
  }
}
