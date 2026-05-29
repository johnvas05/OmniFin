/**
 * Derive the lookup key from a raw merchant name.
 * Rule: lowercase the name, take the first space-delimited token.
 * This matches the key stored in `merchant_mappings.merchant_key`.
 */
export function extractMerchantKey(merchant: string): string {
  const lower = merchant.toLowerCase()
  const first = lower.split(' ')[0]
  // split(' ')[0] is always defined, but fall back to the full name as a safety net
  return first !== undefined && first.length > 0 ? first : lower
}

/**
 * Look up the category assigned to `merchant` from an in-memory mapping table.
 * Returns the categoryId string or null if no mapping exists.
 */
export function findCategoryByMerchant(
  merchant: string,
  mappings: Map<string, string>,
): string | null {
  if (!merchant) return null
  const key = extractMerchantKey(merchant)
  return mappings.get(key) ?? null
}

/**
 * Build a Map<merchantKey, categoryId> from a flat array of mapping rows.
 * Used to convert DB rows into the in-memory lookup structure.
 */
export function buildMappingIndex(
  rows: Array<{ merchantKey: string; categoryId: string }>,
): Map<string, string> {
  return new Map(rows.map((r) => [r.merchantKey, r.categoryId]))
}

/**
 * True when the merchant name contains the given keyword (case-insensitive).
 * Used for built-in category heuristics as a secondary matching pass.
 */
export function merchantContains(merchant: string, keyword: string): boolean {
  return merchant.toLowerCase().includes(keyword.toLowerCase())
}

/** Default heuristic rules: merchant keyword → built-in category slug. */
export const CATEGORY_HEURISTICS: Array<{ keywords: string[]; category: string }> = [
  { keywords: ['netflix', 'spotify', 'youtube', 'disney', 'hbo', 'prime'],      category: 'subscriptions' },
  { keywords: ['supermarket', 'lidl', 'aldi', 'carrefour', 'sklavenitis', 'ab'], category: 'groceries'     },
  { keywords: ['mcdonald', 'burger', 'kfc', 'pizza', 'subway', 'starbucks'],    category: 'dining'        },
  { keywords: ['shell', 'bp', 'esso', 'repsol', 'petrol', 'fuel'],              category: 'transport'     },
  { keywords: ['pharmacy', 'farmakeio', 'hospital', 'clinic', 'doctor'],        category: 'health'        },
  { keywords: ['amazon', 'ebay', 'asos', 'zara', 'h&m'],                       category: 'shopping'      },
]

/**
 * Apply built-in heuristics to find a category for a merchant.
 * Returns the category slug or null if no heuristic matches.
 */
export function applyHeuristics(merchant: string): string | null {
  for (const rule of CATEGORY_HEURISTICS) {
    if (rule.keywords.some((kw) => merchantContains(merchant, kw))) {
      return rule.category
    }
  }
  return null
}

/**
 * Full auto-match pipeline:
 *   1. Check user-defined merchant mappings first (precise).
 *   2. Fall back to built-in keyword heuristics.
 *   3. Return null if neither matches.
 */
export function autoMatch(
  merchant: string,
  mappings: Map<string, string>,
): string | null {
  return findCategoryByMerchant(merchant, mappings) ?? applyHeuristics(merchant)
}
