import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import type { ProcessedProduct, DayData, ProcessedData } from '@/lib/types'

// ─── Parsing helpers ─────────────────────────────────────────────────────────

const SIZE_PATTERN = /^(XS|S|M|L|XL|2XL|3XL|S\/M|M\/L|LXL|UK\d+)$/i
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', 'S/M', 'M/L', 'LXL',
                    'UK6', 'UK7', 'UK8', 'UK9', 'UK10', 'UK11', 'UK12', 'UK13', 'UK14',
                    'NO SIZE']

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SHORT_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
                     'July', 'August', 'September', 'October', 'November', 'December']

function parseDate(raw: string): Date | null {
  // Handles "2026/03/06" or "2026-03-06" or Excel serial numbers
  if (!raw) return null
  const s = String(raw).replace(/\//g, '-')
  const d = new Date(s)
  return isNaN(d.getTime()) ? null : d
}

function formatDateLabel(d: Date): { label: string; fullLabel: string } {
  const dow = SHORT_DAY[d.getUTCDay()]
  const full = DAY_NAMES[d.getUTCDay()]
  const day = d.getUTCDate()
  const mon = MONTH_NAMES[d.getUTCMonth()]
  const fullMon = FULL_MONTHS[d.getUTCMonth()]
  return {
    label: `${dow} ${day} ${mon}`,
    fullLabel: `${full}, ${day} ${fullMon}`,
  }
}

function isSize(s: string) { return SIZE_PATTERN.test(s.trim()) }

function parseItemName(item: string): { baseName: string; size: string; color: string } {
  const bracketMatch = item.match(/^(.+?)\s*\(([^)]+)\)\s*$/)
  if (!bracketMatch) return { baseName: item.trim(), size: 'NO SIZE', color: '' }

  const baseName = bracketMatch[1].trim()
  const inner = bracketMatch[2].trim()

  if (!inner.includes(',')) {
    return isSize(inner)
      ? { baseName, size: inner.toUpperCase(), color: '' }
      : { baseName, size: 'NO SIZE', color: inner }
  }

  const parts = inner.split(',').map(p => p.trim())
  let size = 'NO SIZE'
  const colors: string[] = []
  for (const part of parts) {
    if (isSize(part) && size === 'NO SIZE') size = part.toUpperCase()
    else colors.push(part)
  }
  return { baseName, size, color: colors.join(' / ') }
}

function detectGender(baseName: string): ProcessedProduct['gender'] {
  const lower = baseName.toLowerCase()
  if (lower.startsWith('lds') || lower.startsWith('ladies')) return 'ladies'
  if (lower.startsWith('mns') || lower.startsWith("men's") || lower.startsWith('mens')) return 'mens'
  return 'accessories'
}

function normaliseCategory(raw: string, baseName: string): string {
  if (raw) return raw.toUpperCase()
  const lower = baseName.toLowerCase()
  if (lower.includes('jersey') || lower.includes('bib') || lower.includes('short') || lower.includes('tights')) return 'CYCLING'
  if (lower.includes('shoe') || lower.includes('helmet') || lower.includes('glove')) return 'CYCLING EQ'
  if (lower.includes('pack') || lower.includes('bottle') || lower.includes('vest')) return 'ACCESSORIES'
  return 'OTHER'
}

// ─── Core processor ──────────────────────────────────────────────────────────

function processBuffer(buffer: Buffer): ProcessedData {
  const workbook = XLSX.read(buffer, { type: 'buffer' })
  const sheetName = workbook.SheetNames.includes('Product sales')
    ? 'Product sales'
    : workbook.SheetNames[0]
  const ws = workbook.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, { header: 1, defval: null })

  const dataRows = rows.slice(1).filter(r => r && (r[4] as number) > 0)

  // ── Product aggregation (overall) ─────────────────────────
  const productMap = new Map<string, {
    skus: Set<string>
    gender: ProcessedProduct['gender']
    category: string
    unitPrice: number
    totalRevenue: number
    totalUnits: number
    colours: Set<string>
    sizeBreakdown: Record<string, number>
    transactions: number
  }>()

  // ── Day aggregation ───────────────────────────────────────
  const dayMap = new Map<string, {
    date: string
    revenue: number
    units: number
    transactions: number
    hourly: Map<number, { revenue: number; units: number }>
    products: Map<string, { units: number; revenue: number; category: string; gender: string }>
    categories: Map<string, { units: number; revenue: number }>
  }>()

  for (const row of dataRows) {
    const item      = String(row[2] || '').trim()
    const sku       = String(row[3] || '').trim()
    const qty       = Number(row[4]) || 0
    const unitPrice = Number(row[5]) || 0
    const total     = Number(row[9]) || 0
    const category  = String(row[11] || '').trim()
    const dateRaw   = String(row[0] || '').trim()
    const timeRaw   = String(row[1] || '').trim()

    if (!item || qty === 0) continue

    const { baseName, size, color } = parseItemName(item)
    const gender = detectGender(baseName)
    const cat = normaliseCategory(category, baseName)

    // ── Overall products ──
    if (!productMap.has(baseName)) {
      productMap.set(baseName, {
        skus: new Set(), gender, category: cat, unitPrice,
        totalRevenue: 0, totalUnits: 0,
        colours: new Set(), sizeBreakdown: {}, transactions: 0,
      })
    }
    const p = productMap.get(baseName)!
    p.skus.add(sku)
    p.totalRevenue += total
    p.totalUnits += qty
    if (color) p.colours.add(color)
    p.sizeBreakdown[size] = (p.sizeBreakdown[size] || 0) + qty
    p.transactions++

    // ── Day aggregation ──
    if (dateRaw) {
      if (!dayMap.has(dateRaw)) {
        dayMap.set(dateRaw, {
          date: dateRaw, revenue: 0, units: 0, transactions: 0,
          hourly: new Map(), products: new Map(), categories: new Map(),
        })
      }
      const day = dayMap.get(dateRaw)!
      day.revenue += total
      day.units += qty
      day.transactions++

      // hourly
      const hour = timeRaw ? parseInt(timeRaw.split(':')[0], 10) : 0
      if (!day.hourly.has(hour)) day.hourly.set(hour, { revenue: 0, units: 0 })
      day.hourly.get(hour)!.revenue += total
      day.hourly.get(hour)!.units += qty

      // products per day
      if (!day.products.has(baseName)) day.products.set(baseName, { units: 0, revenue: 0, category: cat, gender })
      day.products.get(baseName)!.units += qty
      day.products.get(baseName)!.revenue += total

      // categories per day
      if (!day.categories.has(cat)) day.categories.set(cat, { units: 0, revenue: 0 })
      day.categories.get(cat)!.units += qty
      day.categories.get(cat)!.revenue += total
    }
  }

  // ── Build products array ──
  const products: ProcessedProduct[] = Array.from(productMap.entries())
    .map(([baseName, p]) => ({
      baseName, skus: Array.from(p.skus), gender: p.gender, category: p.category,
      unitPrice: p.unitPrice, totalRevenue: p.totalRevenue, totalUnits: p.totalUnits,
      colours: Array.from(p.colours), sizeBreakdown: p.sizeBreakdown, transactions: p.transactions,
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue)

  const usedSizes = new Set<string>()
  products.forEach(p => Object.keys(p.sizeBreakdown).forEach(s => usedSizes.add(s)))
  const allSizes = SIZE_ORDER.filter(s => usedSizes.has(s))

  // ── Build days array ──
  const days: DayData[] = Array.from(dayMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(d => {
      const parsed = parseDate(d.date)
      const { label, fullLabel } = parsed
        ? formatDateLabel(parsed)
        : { label: d.date, fullLabel: d.date }

      // Fill hourly gaps 0–23 only for hours that exist
      const hourly = Array.from(d.hourly.entries())
        .map(([hour, v]) => ({ hour, ...v }))
        .sort((a, b) => a.hour - b.hour)

      const peakHour = hourly.reduce((best, h) => h.revenue > best.revenue ? h : best, { hour: 0, revenue: 0, units: 0 }).hour

      const topProducts = Array.from(d.products.entries())
        .map(([baseName, v]) => ({ baseName, ...v }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 8)

      const byCategory = Array.from(d.categories.entries())
        .map(([category, v]) => ({ category, ...v }))
        .sort((a, b) => b.revenue - a.revenue)

      return { date: d.date, label, fullLabel, revenue: d.revenue, units: d.units, transactions: d.transactions, peakHour, hourly, topProducts, byCategory }
    })

  // ── Summary ──
  const totalRevenue     = products.reduce((s, p) => s + p.totalRevenue, 0)
  const totalUnits       = products.reduce((s, p) => s + p.totalUnits, 0)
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

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    const buffer = Buffer.from(await file.arrayBuffer())
    return NextResponse.json(processBuffer(buffer))
  } catch (err) {
    console.error('analyse error', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
