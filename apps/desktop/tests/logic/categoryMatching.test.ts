import { describe, it, expect } from 'vitest'
import {
  extractMerchantKey,
  findCategoryByMerchant,
  buildMappingIndex,
  merchantContains,
  applyHeuristics,
  autoMatch,
  CATEGORY_HEURISTICS,
} from '../../src/main/services/categoryCalc'

// ── extractMerchantKey ────────────────────────────────────────────────────────

describe('extractMerchantKey', () => {
  it('lowercases a single-word merchant', () => {
    expect(extractMerchantKey('NETFLIX')).toBe('netflix')
  })

  it('returns only the first word of a multi-word name', () => {
    expect(extractMerchantKey('Alpha Bank')).toBe('alpha')
  })

  it('lowercases and takes first token of mixed-case multi-word', () => {
    expect(extractMerchantKey('McDonald\'s Restaurant')).toBe('mcdonald\'s')
  })

  it('handles already-lowercase input', () => {
    expect(extractMerchantKey('spotify')).toBe('spotify')
  })

  it('collapses multiple spaces — returns first non-empty token', () => {
    expect(extractMerchantKey('Lidl Supermarket Athens')).toBe('lidl')
  })

  it('numeric merchant name', () => {
    expect(extractMerchantKey('7-Eleven Store')).toBe('7-eleven')
  })

  it('merchant with special characters', () => {
    expect(extractMerchantKey('H&M Clothing')).toBe('h&m')
  })

  it('single-char merchant', () => {
    expect(extractMerchantKey('X')).toBe('x')
  })

  it('merchant with leading and trailing spaces', () => {
    const key = extractMerchantKey('  BP Petrol  ')
    // leading space produces empty first token → falls back to full lower name
    expect(typeof key).toBe('string')
    expect(key.length).toBeGreaterThan(0)
  })

  it('returns consistent results for the same input', () => {
    const a = extractMerchantKey('Starbucks Coffee')
    const b = extractMerchantKey('Starbucks Coffee')
    expect(a).toBe(b)
  })
})

// ── findCategoryByMerchant ────────────────────────────────────────────────────

describe('findCategoryByMerchant', () => {
  const mappings = new Map([
    ['netflix', 'cat-subs'],
    ['lidl',    'cat-grocery'],
    ['bp',      'cat-transport'],
  ])

  it('finds a category for a known merchant (exact key match)', () => {
    expect(findCategoryByMerchant('NETFLIX', mappings)).toBe('cat-subs')
  })

  it('finds a category using the first word of a multi-word merchant', () => {
    expect(findCategoryByMerchant('Lidl Supermarket', mappings)).toBe('cat-grocery')
  })

  it('is case-insensitive', () => {
    expect(findCategoryByMerchant('BP Petrol Station', mappings)).toBe('cat-transport')
  })

  it('returns null for an unknown merchant', () => {
    expect(findCategoryByMerchant('Amazon', mappings)).toBeNull()
  })

  it('returns null for empty merchant string', () => {
    expect(findCategoryByMerchant('', mappings)).toBeNull()
  })

  it('returns null against an empty mapping', () => {
    expect(findCategoryByMerchant('Netflix', new Map())).toBeNull()
  })

  it('returns the correct category when multiple entries exist', () => {
    expect(findCategoryByMerchant('Lidl Athens', mappings)).toBe('cat-grocery')
    expect(findCategoryByMerchant('BP Express', mappings)).toBe('cat-transport')
  })
})

// ── buildMappingIndex ─────────────────────────────────────────────────────────

describe('buildMappingIndex', () => {
  it('converts rows to a Map with correct key→id entries', () => {
    const rows = [
      { merchantKey: 'netflix', categoryId: 'c1' },
      { merchantKey: 'lidl',    categoryId: 'c2' },
    ]
    const map = buildMappingIndex(rows)
    expect(map.get('netflix')).toBe('c1')
    expect(map.get('lidl')).toBe('c2')
  })

  it('returns an empty Map for an empty array', () => {
    expect(buildMappingIndex([])).toEqual(new Map())
  })

  it('later duplicates overwrite earlier entries (last-write-wins)', () => {
    const rows = [
      { merchantKey: 'netflix', categoryId: 'c1' },
      { merchantKey: 'netflix', categoryId: 'c2' },
    ]
    const map = buildMappingIndex(rows)
    expect(map.get('netflix')).toBe('c2')
  })

  it('map size equals the number of unique keys', () => {
    const rows = [
      { merchantKey: 'a', categoryId: 'x' },
      { merchantKey: 'b', categoryId: 'y' },
      { merchantKey: 'c', categoryId: 'z' },
    ]
    expect(buildMappingIndex(rows).size).toBe(3)
  })
})

// ── merchantContains ──────────────────────────────────────────────────────────

describe('merchantContains', () => {
  it('returns true when keyword appears in merchant name (case-insensitive)', () => {
    expect(merchantContains('NETFLIX Monthly', 'netflix')).toBe(true)
  })

  it('returns true for partial match', () => {
    expect(merchantContains('McDonald\'s', 'mcdonald')).toBe(true)
  })

  it('returns false when keyword is absent', () => {
    expect(merchantContains('Lidl Supermarket', 'netflix')).toBe(false)
  })

  it('is case-insensitive both directions', () => {
    expect(merchantContains('starbucks', 'STARBUCKS')).toBe(true)
  })

  it('empty keyword matches everything (String.includes behaviour)', () => {
    expect(merchantContains('Anything', '')).toBe(true)
  })

  it('empty merchant with non-empty keyword returns false', () => {
    expect(merchantContains('', 'netflix')).toBe(false)
  })
})

// ── applyHeuristics ───────────────────────────────────────────────────────────

describe('applyHeuristics', () => {
  it('matches streaming services to "subscriptions"', () => {
    expect(applyHeuristics('Netflix')).toBe('subscriptions')
    expect(applyHeuristics('Spotify Premium')).toBe('subscriptions')
    expect(applyHeuristics('Disney+ Monthly')).toBe('subscriptions')
  })

  it('matches grocery stores to "groceries"', () => {
    expect(applyHeuristics('Lidl Athens')).toBe('groceries')
    expect(applyHeuristics('AB Supermarket')).toBe('groceries')
  })

  it('matches fast food to "dining"', () => {
    expect(applyHeuristics("McDonald's")).toBe('dining')
    expect(applyHeuristics('Starbucks Coffee')).toBe('dining')
  })

  it('matches fuel stations to "transport"', () => {
    expect(applyHeuristics('Shell Petrol')).toBe('transport')
    expect(applyHeuristics('BP Station')).toBe('transport')
  })

  it('matches pharmacies to "health"', () => {
    expect(applyHeuristics('Pharmacy Plus')).toBe('health')
    expect(applyHeuristics('City Hospital')).toBe('health')
  })

  it('matches online retail to "shopping"', () => {
    // "Amazon Prime" intentionally avoided — "prime" hits subscriptions first
    expect(applyHeuristics('Amazon Order')).toBe('shopping')
    expect(applyHeuristics('ASOS Order')).toBe('shopping')
    expect(applyHeuristics('eBay Purchase')).toBe('shopping')
  })

  it('returns null for an unrecognised merchant', () => {
    expect(applyHeuristics('Unknown Merchant XYZ')).toBeNull()
  })

  it('is case-insensitive', () => {
    expect(applyHeuristics('NETFLIX')).toBe('subscriptions')
    expect(applyHeuristics('lidl')).toBe('groceries')
  })

  it('every heuristic rule has at least one keyword', () => {
    CATEGORY_HEURISTICS.forEach((rule) => {
      expect(rule.keywords.length).toBeGreaterThan(0)
    })
  })
})

// ── autoMatch (pipeline) ──────────────────────────────────────────────────────

describe('autoMatch', () => {
  const userMappings = new Map([
    ['alpha', 'cat-bank'],
    ['piraeus', 'cat-bank'],
  ])

  it('prefers user mappings over heuristics', () => {
    // "alpha" is user-mapped; also not in heuristics, so result must come from map
    expect(autoMatch('Alpha Bank', userMappings)).toBe('cat-bank')
  })

  it('falls through to heuristics when no user mapping matches', () => {
    expect(autoMatch('Netflix Subscription', userMappings)).toBe('subscriptions')
  })

  it('returns null when neither user mapping nor heuristic matches', () => {
    expect(autoMatch('Unknown Corp XYZ', userMappings)).toBeNull()
  })

  it('returns null for empty merchant even with full mappings', () => {
    expect(autoMatch('', userMappings)).toBeNull()
  })

  it('user mapping wins over heuristic for same merchant', () => {
    // Suppose user has mapped "amazon" to a custom category
    const customMap = new Map([['amazon', 'cat-custom']])
    // heuristic would give 'shopping', but user mapping should win
    expect(autoMatch('Amazon Order', customMap)).toBe('cat-custom')
  })
})
