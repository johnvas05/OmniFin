import mysql from 'mysql2/promise'

export interface MockBrokerageHolding {
  ticker:       string
  name:         string
  quantity:     number
  currentPrice: number
  currency:     string
  assetType:    'stock' | 'etf' | 'bond' | 'crypto' | 'other'
}

export interface MockBrokerageAuthResult {
  portfolioName: string
  currency:      string
  holdings:      MockBrokerageHolding[]
}

const pool = mysql.createPool({
  host:               process.env['DB_HOST']     ?? '127.0.0.1',
  port:               Number(process.env['DB_PORT'] ?? 3310),
  user:               process.env['DB_USER']     ?? '',
  password:           process.env['DB_PASS']     ?? '',
  database:           process.env['DB_NAME']     ?? 'omnifin',
  waitForConnections: true,
  connectionLimit:    4,
})

export class MockBrokerageApiService {
  async authenticate(
    platform: string,
    username: string,
    password: string,
  ): Promise<MockBrokerageAuthResult> {
    const [accountRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT id, portfolio_name, currency FROM mock_portfolio_accounts WHERE platform_name = ? AND username = ? AND password = ?',
      [platform, username, password],
    )

    if (accountRows.length === 0) {
      throw new Error('Invalid username or password. Please check your credentials and try again.')
    }

    const row = accountRows[0]!

    const [holdingRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT ticker, name, quantity, current_price, currency, asset_type FROM mock_portfolio_holdings WHERE account_id = ? ORDER BY ticker ASC',
      [row['id']],
    )

    return {
      portfolioName: row['portfolio_name'] as string,
      currency:      row['currency']       as string,
      holdings: (holdingRows as mysql.RowDataPacket[]).map((h) => ({
        ticker:       h['ticker']        as string,
        name:         h['name']          as string,
        quantity:     h['quantity']      as number,
        currentPrice: h['current_price'] as number,
        currency:     h['currency']      as string,
        assetType:    h['asset_type']    as 'stock' | 'etf' | 'bond' | 'crypto' | 'other',
      })),
    }
  }
}
