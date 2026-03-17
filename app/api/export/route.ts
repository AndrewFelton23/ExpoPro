import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import type { ProcessedData, ProcessedProduct } from '@/lib/types'

const SIZE_COLS = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', 'S/M', 'M/L', 'LXL',
                   'UK6', 'UK7', 'UK8', 'UK9', 'UK10', 'UK11', 'UK12', 'UK13', 'UK14', 'NO SIZE']

function fmt(n: number) {
  return `R${n.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function buildSalesSheet(data: ProcessedData): (string | number | null)[][] {
  const sizes = data.allSizes.length ? data.allSizes : SIZE_COLS

  // Header rows
  const hdr1 = ['Item No', 'Category', 'Description', 'Colour', 'Unit Price', 'Total Income',
    'Unit Cost', 'Margin', 'Stock Taken', 'Possible Income', null, 'TOTAL',
    ...sizes.map((s, i) => i === 0 ? 'Units Sold' : null)]

  const hdr2 = [null, null, null, null, null, null, null, null, null, null, null, null,
    ...sizes]

  const rows: (string | number | null)[][] = [hdr1, hdr2]

  const GENDER_ORDER: ProcessedProduct['gender'][] = ['ladies', 'mens', 'accessories']
  const LABELS: Record<string, string> = { ladies: 'Ladies', mens: 'Mens', accessories: 'Accessories' }

  for (const gender of GENDER_ORDER) {
    const group = data.products.filter(p => p.gender === gender)
    if (!group.length) continue

    // Section header row
    const sectionHdr: (string | number | null)[] = [LABELS[gender], ...Array(11 + sizes.length).fill(null)]
    rows.push(sectionHdr)

    for (const p of group) {
      const sizeVals = sizes.map(s => p.sizeBreakdown[s] || null)
      rows.push([
        p.skus[0] || '',
        p.category,
        p.baseName,
        p.colours.join(' / ') || '',
        p.unitPrice,
        p.totalRevenue,
        null, // unit cost — not in raw data
        null, // margin — not in raw data
        null, // stock taken — not in raw data
        null, // possible income — not in raw data
        null,
        p.totalUnits,
        ...sizeVals,
      ])
    }
  }

  // Totals row
  const totalRow: (string | number | null)[] = [
    null, null, null, null,
    null,
    data.summary.totalRevenue,
    null, null, null, null, null,
    data.summary.totalUnits,
    ...Array(sizes.length).fill(null),
  ]
  rows.push([null, ...Array(11 + sizes.length).fill(null)])
  rows.push(totalRow)

  return rows
}

function buildSummarySheet(data: ProcessedData): (string | number | null)[][] {
  const rows: (string | number | null)[][] = []

  rows.push(['Overall Summary', null, null])
  rows.push(['Category', 'Units', 'Revenue'])
  for (const c of data.summary.byCategory) {
    rows.push([c.category, c.units, c.revenue])
  }
  rows.push([null, data.summary.totalUnits, data.summary.totalRevenue])

  rows.push([null])
  rows.push(['Gender Breakdown', null, null])
  rows.push(['Gender', 'Units', 'Revenue'])
  for (const g of data.summary.byGender) {
    const label = g.gender.charAt(0).toUpperCase() + g.gender.slice(1)
    rows.push([label, g.units, g.revenue])
  }

  rows.push([null])
  rows.push(['Top 7 Best Sellers by Units'])
  rows.push(['Description', 'Category / Gender', 'Units', 'Revenue'])
  for (const t of data.summary.topSellers) {
    rows.push([t.baseName, t.gender, t.totalUnits, t.totalRevenue])
  }

  return rows
}

export async function POST(req: NextRequest) {
  try {
    const data: ProcessedData = await req.json()

    const wb = XLSX.utils.book_new()

    const salesRows = buildSalesSheet(data)
    const salesWs   = XLSX.utils.aoa_to_sheet(salesRows)
    XLSX.utils.book_append_sheet(wb, salesWs, 'SALES')

    const summaryRows = buildSummarySheet(data)
    const summaryWs   = XLSX.utils.aoa_to_sheet(summaryRows)
    XLSX.utils.book_append_sheet(wb, summaryWs, 'SUMMARY')

    const buf = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string
    const binary = atob(buf)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)

    return new Response(bytes.buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="sales-report-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      },
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
