export type Category = 'footwear' | 'clothing' | 'accessories' | 'nutrition' | 'equipment' | 'other'
export type PaymentMethod = 'cash' | 'card' | 'other'

export interface Product {
  id: string
  name: string
  price: number
  category: Category
}

export interface Sale {
  id: string
  productId: string
  productName: string
  productCategory: Category
  quantity: number
  unitPrice: number
  total: number
  paymentMethod: PaymentMethod
  timestamp: number
}

export interface ProductStats {
  [productId: string]: { units: number; revenue: number }
}

export interface GoalSettings {
  target: number
  enabled: boolean
}

// ─── Excel Import / Expo Analytics Types ──────────────────────────────────────

export interface ProcessedProduct {
  baseName: string
  skus: string[]
  gender: 'ladies' | 'mens' | 'accessories'
  category: string
  unitPrice: number
  totalRevenue: number
  totalUnits: number
  colours: string[]
  sizeBreakdown: Record<string, number>
  transactions: number
}

export interface DayData {
  date: string       // "2026/03/06"
  label: string      // "Sat 6 Mar"
  fullLabel: string  // "Saturday, 6 March"
  revenue: number
  units: number
  transactions: number
  peakHour: number
  hourly: { hour: number; revenue: number; units: number }[]
  topProducts: { baseName: string; units: number; revenue: number; category: string; gender: string }[]
  byCategory: { category: string; units: number; revenue: number }[]
}

export interface StockItem {
  sku: string
  baseName: string
  colour: string
  category: string
  totalQty: number
  sizeBreakdown: Record<string, number>
  expoRSP: number
}

export interface SelloutInfo {
  baseName: string        // matched name from sales data
  stockName: string       // original name from stocklist
  totalStock: number
  totalSold: number
  remaining: number       // negative when oversold
  sellThroughPct: number  // can exceed 100 when oversold
  soldOutDay: string | null
  soldOutDayLabel: string | null
  conflict: 'oversold' | null
}

export interface StockReport {
  sellouts: SelloutInfo[]
  unmatchedStock: string[]  // stocklist names with no sales match
  unmatchedSales: string[]  // sold product names not found in stocklist
}

export interface ProcessedData {
  products: ProcessedProduct[]
  allSizes: string[]
  days: DayData[]
  summary: {
    totalRevenue: number
    totalUnits: number
    totalTransactions: number
    byCategory: { category: string; units: number; revenue: number }[]
    byGender: { gender: string; units: number; revenue: number }[]
    topSellers: { baseName: string; totalUnits: number; totalRevenue: number; gender: string }[]
  }
  stockItems?: StockItem[]
  stockNameMap?: Record<string, string>  // salesBaseName → stockBaseName (manual matches)
  fieldSize?: number          // number of registered participants at this expo
  eventType?: import('./eventTypes').EventType
  eventDate?: string          // user-set event date label, e.g. "12–14 April 2026"
}

export interface Expo {
  id: string
  name: string
  importedAt: number
  data: ProcessedData
}
