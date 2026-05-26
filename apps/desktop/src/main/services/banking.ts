import type { BankAccount, ConnectBankInput, Transaction } from '../../shared/schema'

export interface BankingService {
  connect(input: ConnectBankInput): Promise<BankAccount>
  getAccounts(): Promise<BankAccount[]>
  getTransactions(accountId: string): Promise<Transaction[]>
  sync(accountId: string): Promise<Transaction[]>
  getTotalBalance(): Promise<number>
}

export class MockBankingService implements BankingService {
  private accounts: BankAccount[] = [
    { id: '1', bankName: 'Eurobank',     iban: 'GR1601101250000000012300695', balance: 4250.80,  currency: 'EUR' },
    { id: '2', bankName: 'Alpha Bank',   iban: 'GR7201402010030000027060079', balance: 1890.35,  currency: 'EUR' },
    { id: '3', bankName: 'Piraeus Bank', iban: 'GR5801720530005300075123690', balance: 12500.00, currency: 'EUR' },
  ]

  private transactions: Transaction[] = [
    { id: 't1', accountId: '1', amount: -45.20,  currency: 'EUR', merchant: 'Sklavenitis',   status: 'pending', date: new Date('2025-05-20') },
    { id: 't2', accountId: '1', amount: -12.50,  currency: 'EUR', merchant: 'METRO',          status: 'pending', date: new Date('2025-05-18') },
    { id: 't3', accountId: '1', amount: -89.00,  currency: 'EUR', merchant: 'DEI',            description: 'Electricity', status: 'pending', date: new Date('2025-05-15') },
    { id: 't4', accountId: '2', amount: -35.60,  currency: 'EUR', merchant: 'Shell',          status: 'pending', date: new Date('2025-05-22') },
    { id: 't5', accountId: '2', amount: 1500.00, currency: 'EUR', merchant: 'Employer',       description: 'Salary', status: 'pending', date: new Date('2025-05-01') },
    { id: 't6', accountId: '3', amount: -250.00, currency: 'EUR', merchant: 'Rent',           status: 'pending', date: new Date('2025-05-05') },
  ]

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
