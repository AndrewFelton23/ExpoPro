import { supabase } from './supabase'
import type { Expo, Product, GoalSettings, ProcessedData, DayData, ProcessedProduct, StockItem } from './types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function uid(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  return user.id
}

// ─── Expos ────────────────────────────────────────────────────────────────────

export async function getExpos(): Promise<Expo[]> {
  const { data, error } = await supabase
    .from('expos')
    .select('id, name, imported_at, data')
    .order('imported_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(r => ({
    id: r.id,
    name: r.name,
    importedAt: new Date(r.imported_at).getTime(),
    data: r.data as ProcessedData,
  }))
}

export async function upsertExpo(expo: Expo): Promise<void> {
  const userId = await uid()
  const { error } = await supabase.from('expos').upsert({
    id: expo.id,
    user_id: userId,
    name: expo.name,
    imported_at: new Date(expo.importedAt).toISOString(),
    data: expo.data,
  })
  if (error) throw error
}

export async function deleteExpoById(id: string): Promise<void> {
  const { error } = await supabase.from('expos').delete().eq('id', id)
  if (error) throw error
}

// ─── Products ─────────────────────────────────────────────────────────────────

export async function getProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, price, category')
    .order('name')
  if (error) throw error
  return (data ?? []) as Product[]
}

export async function insertProduct(product: Product): Promise<void> {
  const userId = await uid()
  const { error } = await supabase.from('products').insert({
    id: product.id,
    user_id: userId,
    name: product.name,
    price: product.price,
    category: product.category,
  })
  if (error) throw error
}

export async function updateProduct(id: string, data: Omit<Product, 'id'>): Promise<void> {
  const { error } = await supabase.from('products').update(data).eq('id', id)
  if (error) throw error
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw error
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export async function getSettings(): Promise<{ goal: GoalSettings; activeExpoId: string | null }> {
  const { data } = await supabase
    .from('user_settings')
    .select('goal_target, goal_enabled, active_expo_id')
    .maybeSingle()
  if (!data) return { goal: { target: 1000, enabled: false }, activeExpoId: null }
  return {
    goal: { target: Number(data.goal_target), enabled: data.goal_enabled },
    activeExpoId: data.active_expo_id ?? null,
  }
}

export async function saveSettings(goal: GoalSettings, activeExpoId: string | null): Promise<void> {
  const userId = await uid()
  const { error } = await supabase.from('user_settings').upsert({
    user_id: userId,
    goal_target: goal.target,
    goal_enabled: goal.enabled,
    active_expo_id: activeExpoId,
    updated_at: new Date().toISOString(),
  })
  if (error) throw error
}

// ─── Merge Logic ──────────────────────────────────────────────────────────────

export function mergeExpoData(existing: ProcessedData, incoming: ProcessedData): ProcessedData {
  const dayMap = new Map<string, DayData>()
  for (const d of existing.days) dayMap.set(d.date, d)
  for (const d of incoming.days) dayMap.set(d.date, d)
  const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date))

  const productMap = new Map<string, ProcessedProduct>()
  for (const p of existing.products) productMap.set(p.baseName, { ...p })
  for (const p of incoming.products) productMap.set(p.baseName, { ...p })
  const products = Array.from(productMap.values()).sort((a, b) => b.totalRevenue - a.totalRevenue)

  const SIZE_ORDER = ['XS','S','M','L','XL','2XL','3XL','S/M','M/L','LXL',
    'UK6','UK7','UK8','UK9','UK10','UK11','UK12','UK13','UK14','NO SIZE']
  const usedSizes = new Set<string>()
  products.forEach(p => Object.keys(p.sizeBreakdown).forEach(s => usedSizes.add(s)))
  const allSizes = SIZE_ORDER.filter(s => usedSizes.has(s))

  const totalRevenue      = products.reduce((s, p) => s + p.totalRevenue, 0)
  const totalUnits        = products.reduce((s, p) => s + p.totalUnits, 0)
  const totalTransactions = products.reduce((s, p) => s + p.transactions, 0)

  const catMap = new Map<string, { units: number; revenue: number }>()
  const genMap = new Map<string, { units: number; revenue: number }>()
  for (const p of products) {
    if (!catMap.has(p.category)) catMap.set(p.category, { units: 0, revenue: 0 })
    catMap.get(p.category)!.units += p.totalUnits; catMap.get(p.category)!.revenue += p.totalRevenue
    if (!genMap.has(p.gender)) genMap.set(p.gender, { units: 0, revenue: 0 })
    genMap.get(p.gender)!.units += p.totalUnits; genMap.get(p.gender)!.revenue += p.totalRevenue
  }
  const topSellers = [...products].sort((a, b) => b.totalUnits - a.totalUnits).slice(0, 7)
    .map(p => ({ baseName: p.baseName, totalUnits: p.totalUnits, totalRevenue: p.totalRevenue, gender: p.gender }))

  return {
    products, allSizes, days,
    summary: {
      totalRevenue, totalUnits, totalTransactions,
      byCategory: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })).sort((a, b) => b.revenue - a.revenue),
      byGender:   Array.from(genMap.entries()).map(([gender, v])   => ({ gender, ...v })),
      topSellers,
    },
  }
}

export function computeSellouts(
  stockItems: StockItem[],
  days: import('./types').DayData[],
  products: import('./types').ProcessedProduct[],
  nameMap?: Record<string, string>,   // salesBaseName → stockBaseName
): import('./types').StockReport {
  function norm(s: string): string {
    return s.toLowerCase()
      .replace(/men's|men\u2019s/g, 'mens').replace(/\bmns\b/g, 'mens')
      .replace(/ladies'/g, 'ladies').replace(/\blds\b/g, 'ladies')
      .replace(/[''`]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
  }

  // Aggregate stock by normalised base name (sum across colours)
  const stockMap = new Map<string, { totalQty: number; stockName: string }>()
  for (const item of stockItems) {
    const key = norm(item.baseName)
    const ex = stockMap.get(key)
    if (ex) ex.totalQty += item.totalQty
    else stockMap.set(key, { totalQty: item.totalQty, stockName: item.baseName })
  }

  const matchedSalesKeys = new Set<string>()
  const results: import('./types').SelloutInfo[] = []

  // Build a reverse lookup from norm(stockBaseName) → normSalesName using the manual map
  const manualStockToSales = new Map<string, string>()
  if (nameMap) {
    for (const [salesName, stockName] of Object.entries(nameMap)) {
      manualStockToSales.set(norm(stockName), norm(salesName))
    }
  }

  for (const [normName, stock] of Array.from(stockMap)) {
    // Check manual match first, then fall back to auto normalised match
    const mappedSalesNorm = manualStockToSales.get(normName)
    const matched = mappedSalesNorm
      ? products.find(p => norm(p.baseName) === mappedSalesNorm)
      : products.find(p => norm(p.baseName) === normName)

    if (!matched) {
      // Stock item has no sales match — tracked as unmatchedStock below
      continue
    }

    matchedSalesKeys.add(norm(matched.baseName))

    const totalSold   = matched.totalUnits
    const totalStock  = stock.totalQty
    const remaining   = totalStock - totalSold          // allow negative
    const sellThroughPct = totalStock > 0 ? (totalSold / totalStock) * 100 : 0  // allow > 100
    const conflict: import('./types').SelloutInfo['conflict'] = totalSold > totalStock ? 'oversold' : null

    let soldOutDay: string | null = null
    let soldOutDayLabel: string | null = null

    if (totalSold >= totalStock) {
      let cumulative = 0
      for (const day of days) {
        const dp = day.topProducts.find(p => norm(p.baseName) === normName)
        if (dp) {
          cumulative += dp.units
          if (cumulative >= totalStock) {
            soldOutDay = day.date; soldOutDayLabel = day.label; break
          }
        }
      }
      if (!soldOutDay && days.length > 0) {
        soldOutDay = days[days.length - 1].date
        soldOutDayLabel = days[days.length - 1].label
      }
    }

    results.push({
      baseName: matched.baseName,
      stockName: stock.stockName,
      totalStock, totalSold, remaining, sellThroughPct,
      soldOutDay, soldOutDayLabel, conflict,
    })
  }

  // Sort: conflicts first, then by sell-through desc
  results.sort((a, b) => {
    if (a.conflict && !b.conflict) return -1
    if (!a.conflict && b.conflict) return 1
    return b.sellThroughPct - a.sellThroughPct
  })

  // Stocklist items with no matching sales product
  const unmatchedStock = Array.from(stockMap.entries())
    .filter(([normName]) => !products.find(p => norm(p.baseName) === normName))
    .map(([, s]) => s.stockName)

  // Sold products not present in stocklist at all
  const unmatchedSales = products
    .filter(p => !stockMap.has(norm(p.baseName)))
    .map(p => p.baseName)

  return { sellouts: results, unmatchedStock, unmatchedSales }
}
