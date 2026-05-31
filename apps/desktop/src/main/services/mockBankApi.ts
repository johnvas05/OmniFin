import mysql from 'mysql2/promise'

export interface MockBankAccount {
  bankName:  string
  iban:      string
  balance:   number
  currency:  string
  ownerName: string
}

export interface MockBankTransaction {
  amount:      number
  currency:    string
  merchant:    string
  description: string
  date:        Date
}

export interface MockBankAuthResult {
  account:      MockBankAccount
  transactions: MockBankTransaction[]
}

const pool = mysql.createPool({
  host:     process.env['DB_HOST']     ?? '127.0.0.1',
  port:     Number(process.env['DB_PORT'] ?? 3310),
  user:     process.env['DB_USER']     ?? '',
  password: process.env['DB_PASS']     ?? '',
  database: process.env['DB_NAME'] ?? 'omnifin',
  waitForConnections: true,
  connectionLimit:    4,
})

export class MockBankApiService {
  async authenticate(
    bankName: string,
    username: string,
    password: string,
  ): Promise<MockBankAuthResult> {
    const [accountRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT id, bank_name, iban, balance, currency, full_name FROM mock_bank_accounts WHERE bank_name = ? AND username = ? AND password = ?',
      [bankName, username, password],
    )

    if (accountRows.length === 0) {
      throw new Error('Invalid username or password. Please check your credentials and try again.')
    }

    const row = accountRows[0]!
    return this._buildResult(row)
  }

  async getByIban(iban: string): Promise<MockBankAuthResult | null> {
    const [accountRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT id, bank_name, iban, balance, currency, full_name FROM mock_bank_accounts WHERE iban = ?',
      [iban],
    )
    if (accountRows.length === 0) return null
    return this._buildResult(accountRows[0]!)
  }

  private async _buildResult(row: mysql.RowDataPacket): Promise<MockBankAuthResult> {
    const [txRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT amount, currency, merchant, description, date FROM mock_bank_transactions WHERE account_id = ? ORDER BY date DESC',
      [row['id']],
    )
    return {
      account: {
        bankName:  row['bank_name'] as string,
        iban:      row['iban']      as string,
        balance:   row['balance']   as number,
        currency:  row['currency']  as string,
        ownerName: row['full_name'] as string,
      },
      transactions: (txRows as mysql.RowDataPacket[]).map((t) => ({
        amount:      t['amount']      as number,
        currency:    t['currency']    as string,
        merchant:    t['merchant']    as string,
        description: (t['description'] as string | null) ?? '',
        date:        new Date(t['date'] as string),
      })),
    }
  }
}
