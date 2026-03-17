import { Product, GoalSettings, Expo, ProcessedData, DayData, ProcessedProduct } from './types'
import { genId } from './utils'

function get<T>(key: string, def: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : def
  } catch { return def }
}
function set(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

// ─── Products ─────────────────────────────────────────────────────────────────

const PRODUCTS_KEY = 'graphly_products'

export function getProducts(): Product[] { return get<Product[]>(PRODUCTS_KEY, []) }
export function saveProducts(arr: Product[]) { set(PRODUCTS_KEY, arr) }

export function addProduct(data: Omit<Product, 'id'>): Product {
  const products = getProducts()
  const p: Product = { id: genId(), ...data }
  products.push(p)
  saveProducts(products)
  return p
}
export function updateProduct(id: string, data: Omit<Product, 'id'>) {
  saveProducts(getProducts().map(p => p.id === id ? { ...p, ...data } : p))
}
export function deleteProduct(id: string) {
  saveProducts(getProducts().filter(p => p.id !== id))
}

// ─── Goal ─────────────────────────────────────────────────────────────────────

const GOAL_KEY = 'graphly_goal'
const DEFAULT_GOAL: GoalSettings = { target: 1000, enabled: false }
export function getGoal(): GoalSettings { return get<GoalSettings>(GOAL_KEY, DEFAULT_GOAL) }
export function saveGoal(g: GoalSettings) { set(GOAL_KEY, g) }

// ─── Expos ────────────────────────────────────────────────────────────────────

const EXPOS_KEY       = 'graphly_expos'
const ACTIVE_EXPO_KEY = 'graphly_active_expo'

export function getExpos(): Expo[] { return get<Expo[]>(EXPOS_KEY, []) }
export function saveExpos(expos: Expo[]) { set(EXPOS_KEY, expos) }
export function getActiveExpoId(): string | null { return get<string | null>(ACTIVE_EXPO_KEY, null) }
export function setActiveExpoId(id: string | null) { set(ACTIVE_EXPO_KEY, id) }

export function upsertExpo(expo: Expo): void {
  const expos = getExpos()
  const idx = expos.findIndex(e => e.id === expo.id)
  if (idx >= 0) expos[idx] = expo
  else expos.push(expo)
  saveExpos(expos)
}

export function deleteExpoById(id: string): void {
  saveExpos(getExpos().filter(e => e.id !== id))
}

/** Merge two ProcessedData objects. Incoming days replace matching dates; new dates are added.
 *  Products are merged by baseName using the same date-replacement logic. */
export function mergeExpoData(existing: ProcessedData, incoming: ProcessedData): ProcessedData {
  // Days: incoming replaces same date, new dates appended
  const dayMap = new Map<string, DayData>()
  for (const d of existing.days) dayMap.set(d.date, d)
  for (const d of incoming.days) dayMap.set(d.date, d)
  const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date))

  // Products: incoming replaces same baseName (avoids double-counting replaced days)
  const productMap = new Map<string, ProcessedProduct>()
  for (const p of existing.products) productMap.set(p.baseName, { ...p })
  for (const p of incoming.products) productMap.set(p.baseName, { ...p })
  const products = Array.from(productMap.values()).sort((a, b) => b.totalRevenue - a.totalRevenue)

  const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', 'S/M', 'M/L', 'LXL',
    'UK6', 'UK7', 'UK8', 'UK9', 'UK10', 'UK11', 'UK12', 'UK13', 'UK14', 'NO SIZE']
  const usedSizes = new Set<string>()
  products.forEach(p => Object.keys(p.sizeBreakdown).forEach(s => usedSizes.add(s)))
  const allSizes = SIZE_ORDER.filter(s => usedSizes.has(s))

  // Recalculate summary
  const totalRevenue      = products.reduce((s, p) => s + p.totalRevenue, 0)
  const totalUnits        = products.reduce((s, p) => s + p.totalUnits, 0)
  const totalTransactions = products.reduce((s, p) => s + p.transactions, 0)

  const catMap = new Map<string, { units: number; revenue: number }>()
  const genMap = new Map<string, { units: number; revenue: number }>()
  for (const p of products) {
    if (!catMap.has(p.category)) catMap.set(p.category, { units: 0, revenue: 0 })
    catMap.get(p.category)!.units   += p.totalUnits
    catMap.get(p.category)!.revenue += p.totalRevenue
    if (!genMap.has(p.gender)) genMap.set(p.gender, { units: 0, revenue: 0 })
    genMap.get(p.gender)!.units   += p.totalUnits
    genMap.get(p.gender)!.revenue += p.totalRevenue
  }
  const topSellers = [...products]
    .sort((a, b) => b.totalUnits - a.totalUnits)
    .slice(0, 7)
    .map(p => ({ baseName: p.baseName, totalUnits: p.totalUnits, totalRevenue: p.totalRevenue, gender: p.gender }))

  return {
    products, allSizes, days,
    summary: {
      totalRevenue, totalUnits, totalTransactions,
      byCategory: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })).sort((a, b) => b.revenue - a.revenue),
      byGender: Array.from(genMap.entries()).map(([gender, v]) => ({ gender, ...v })),
      topSellers,
    },
  }
}

// ─── Seed ─────────────────────────────────────────────────────────────────────

const SEED: Omit<Product, 'id'>[] = [
  { name: 'Trail Runner Pro',       price: 149.99, category: 'footwear' },
  { name: 'Road Racer Lite',        price: 129.99, category: 'footwear' },
  { name: 'Performance Tee',        price:  34.99, category: 'clothing' },
  { name: 'Compression Shorts',     price:  49.99, category: 'clothing' },
  { name: 'Running Belt',           price:  24.99, category: 'accessories' },
  { name: 'Hydration Vest',         price:  89.99, category: 'accessories' },
  { name: 'Energy Gel Pack',        price:   2.50, category: 'nutrition' },
  { name: 'Electrolyte Tabs',       price:   1.99, category: 'nutrition' },
  { name: 'GPS Watch',              price: 299.99, category: 'equipment' },
  { name: 'Foam Roller',            price:  39.99, category: 'equipment' },
  { name: 'Event Tote Bag',         price:  12.99, category: 'other' },
  { name: 'Finisher Medal Display', price:  29.99, category: 'other' },
]
export function seedIfEmpty() {
  if (getProducts().length === 0) SEED.forEach(s => addProduct(s))
}
