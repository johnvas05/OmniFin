import type { Category, AssignCategoryInput, CreateCategoryInput } from '../../shared/schema'

export interface CategoryService {
  list(): Promise<Category[]>
  assign(input: AssignCategoryInput): Promise<void>
  create(input: CreateCategoryInput): Promise<Category>
  bulkReassign(merchant: string, categoryId: string): Promise<number>
  autoMatch(merchant: string): string | null
}

const MERCHANT_MAP: Record<string, string> = {
  sklavenitis: 'cat-groceries',
  metro:       'cat-groceries',
  ab:          'cat-groceries',
  lidl:        'cat-groceries',
  dei:         'cat-utilities',
  eydap:       'cat-utilities',
  cosmote:     'cat-utilities',
  shell:       'cat-transport',
  bp:          'cat-transport',
  avin:        'cat-transport',
  employer:    'cat-income',
  salary:      'cat-income',
  rent:        'cat-housing',
}

export class MockCategoryService implements CategoryService {
  private categories: Category[] = [
    { id: 'cat-groceries',  name: 'Groceries',   icon: '🛒', isCustom: false },
    { id: 'cat-utilities',  name: 'Utilities',   icon: '💡', isCustom: false },
    { id: 'cat-transport',  name: 'Transport',   icon: '🚗', isCustom: false },
    { id: 'cat-income',     name: 'Income',      icon: '💰', isCustom: false },
    { id: 'cat-housing',    name: 'Housing',     icon: '🏠', isCustom: false },
    { id: 'cat-dining',     name: 'Dining Out',  icon: '🍽️', isCustom: false },
    { id: 'cat-health',     name: 'Health',      icon: '🏥', isCustom: false },
    { id: 'cat-other',      name: 'Other',       icon: '📦', isCustom: false },
  ]

  private assignments = new Map<string, string>() // transactionId → categoryId

  async list(): Promise<Category[]> { return this.categories }

  async assign(input: AssignCategoryInput): Promise<void> {
    this.assignments.set(input.transactionId, input.categoryId)
  }

  async create(input: CreateCategoryInput): Promise<Category> {
    const cat: Category = {
      id:       `cat-custom-${Date.now()}`,
      name:     input.name,
      icon:     input.icon ?? null,
      isCustom: true,
    }
    this.categories.push(cat)
    return cat
  }

  async bulkReassign(merchant: string, categoryId: string): Promise<number> {
    const key = merchant.toLowerCase()
    MERCHANT_MAP[key] = categoryId
    return 1
  }

  autoMatch(merchant: string): string | null {
    const key = merchant.toLowerCase().split(' ')[0] ?? ''
    return MERCHANT_MAP[key] ?? null
  }
}
