export const APP_NAME = 'OmniFin'
export const DB_FILENAME = 'omnifin.db'
export const DEFAULT_CURRENCY = 'EUR'

export const ASSET_CATEGORIES = [
  'Real Estate',
  'Vehicle',
  'Jewelry',
  'Art',
  'Electronics',
  'Collectibles',
  'Other',
] as const

export const EXPENSE_PERIODS = ['daily', 'weekly', 'monthly', 'yearly'] as const

export const SUPPORTED_CHAINS = ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base'] as const
