import type { BankAccount, ConnectBankInput, Transaction } from '../../shared/schema'

export interface BankingService {
  connect(input: ConnectBankInput): Promise<BankAccount>
  getAccounts(): Promise<BankAccount[]>
  getTransactions(accountId: string): Promise<Transaction[]>
  sync(accountId: string): Promise<Transaction[]>
  getTotalBalance(): Promise<number>
}

export class MockBankingService implements BankingService {
  // Seed data lives in apps/desktop/seeds/mock-data.sql. This in-memory
  // implementation is only used as the BankingService injected into
  // MockLiquidityService — for the real DB-backed path see bankingDb.ts.
  private accounts:     BankAccount[] = []
  private transactions: Transaction[] = []

  async getAccounts(): Promise<BankAccount[]> {
    return this.accounts
  }

  async getTransactions(accountId: string): Promise<Transaction[]> {
    return this.transactions.filter((t) => t.accountId === accountId)
  }

  async sync(accountId: string): Promise<Transaction[]> {
    return this.getTransactions(accountId)
  }

  async connect(input: ConnectBankInput): Promise<BankAccount> {
    const account: BankAccount = {
      id:       String(this.accounts.length + 1),
      bankName: input.bankName,
      iban:     input.iban,
      balance:  input.initialBalance ?? 0,
      currency: input.currency ?? 'EUR',
    }
    this.accounts.push(account)
    return account
  }

  async getTotalBalance(): Promise<number> {
    return this.accounts.reduce((sum, a) => sum + a.balance, 0)
  }
}
