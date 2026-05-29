import { eq } from 'drizzle-orm'
import bcrypt from 'bcryptjs'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { users } from '../../shared/schema/user'
import type { User, LoginResult } from '../../shared/schema'

const SALT_ROUNDS = 10

export class AuthService {
  private currentUserId: string | null = null

  getCurrentUserId(): string | null {
    return this.currentUserId
  }

  requireUserId(): string {
    if (!this.currentUserId) throw new Error('Not authenticated')
    return this.currentUserId
  }

  async login(email: string, password: string): Promise<LoginResult> {
    const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1)
    if (!row) return { ok: false, error: 'Invalid email or password' }

    const valid = await bcrypt.compare(password, row.passwordHash)
    if (!valid) return { ok: false, error: 'Invalid email or password' }

    this.currentUserId = row.id
    return {
      ok:   true,
      user: { id: row.id, name: row.name, email: row.email, createdAt: row.createdAt },
    }
  }

  logout(): void {
    this.currentUserId = null
  }

  async getCurrentUser(): Promise<User | null> {
    if (!this.currentUserId) return null
    const [row] = await db.select().from(users).where(eq(users.id, this.currentUserId)).limit(1)
    if (!row) return null
    return { id: row.id, name: row.name, email: row.email, createdAt: row.createdAt }
  }

  async register(name: string, email: string, password: string): Promise<LoginResult> {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email.toLowerCase())).limit(1)
    if (existing.length > 0) return { ok: false, error: 'An account with that email already exists' }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
    const id = createId()
    await db.insert(users).values({
      id,
      name:  name.trim(),
      email: email.toLowerCase(),
      passwordHash,
    })

    this.currentUserId = id
    return {
      ok:   true,
      user: { id, name: name.trim(), email: email.toLowerCase(), createdAt: new Date() },
    }
  }

  async seedTestUsers(): Promise<void> {
    const existing = await db.select({ id: users.id }).from(users).limit(1)
    if (existing.length > 0) return

    const testAccounts = [
      { name: 'Alice', email: 'alice@test.com', password: 'alice123' },
      { name: 'Bob',   email: 'bob@test.com',   password: 'bob123' },
    ]

    for (const acc of testAccounts) {
      const passwordHash = await bcrypt.hash(acc.password, SALT_ROUNDS)
      await db.insert(users).ignore().values({
        id: createId(),
        name: acc.name,
        email: acc.email,
        passwordHash,
      })
    }

    console.log('[auth] seeded test users:')
    console.log('[auth]   alice@test.com / alice123')
    console.log('[auth]   bob@test.com   / bob123')
  }
}
