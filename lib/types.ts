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
}

export interface Expo {
  id: string
  name: string
  importedAt: number
  data: ProcessedData
}
