import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import type { StockItem } from '@/lib/types'

const APPAREL_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']
const EQUIP_SIZES   = ['610ML', '2L', 'NOSIZE', 'XS', 'S', 'M', 'L', 'XL', '2XL', 'SM', 'ML', 'LXL',
                       'UK5', 'UK6', 'UK7', 'UK8', 'UK9', 'UK10', 'UK11', 'UK12']

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const buffer = Buffer.from(await file.arrayBuffer())
    const wb = XLSX.read(buffer, { type: 'buffer' })
    const items: StockItem[] = []

    // Apparel sheet
    const apparelWS = wb.Sheets['Apparel']
    if (apparelWS) {
      const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(apparelWS, { header: 1, defval: null })
      for (const row of rows.slice(3)) {
        const sku    = String(row[0] || '').trim()
        const desc   = String(row[1] || '').trim()
        const colour = String(row[2] || '').trim()
        if (!sku || !desc || !colour) continue
        const sizeBreakdown: Record<string, number> = {}
        let totalQty = 0
        APPAREL_SIZES.forEach((size, i) => {
          const qty = Number(row[3 + i]) || 0
          if (qty > 0) { sizeBreakdown[size] = qty; totalQty += qty }
        })
        if (totalQty === 0) continue
        items.push({ sku, baseName: desc, colour, category: 'CYCLING', totalQty, sizeBreakdown, expoRSP: Number(row[12]) || 0 })
      }
    }

    // Equip & Acc sheet
    const equipWS = wb.Sheets['Equip & Acc']
    if (equipWS) {
      const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(equipWS, { header: 1, defval: null })
      for (const row of rows.slice(3)) {
        const category = String(row[0] || '').trim()
        const sku      = String(row[1] || '').trim()
        const desc     = String(row[2] || '').trim()
        const colour   = String(row[3] || '').trim()
        if (!sku || !desc) continue
        const sizeBreakdown: Record<string, number> = {}
        let totalQty = 0
        EQUIP_SIZES.forEach((size, i) => {
          const qty = Number(row[4 + i]) || 0
          if (qty > 0) { sizeBreakdown[size] = qty; totalQty += qty }
        })
        if (totalQty === 0) continue
        items.push({ sku, baseName: desc, colour, category, totalQty, sizeBreakdown, expoRSP: Number(row[26]) || 0 })
      }
    }

    return NextResponse.json(items)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
