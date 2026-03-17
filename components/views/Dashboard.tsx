'use client'
import { useState, useRef } from 'react'
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  ArcElement, Tooltip, Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'
import { useApp } from '@/context/AppContext'
import StockMatcher from '../StockMatcher'
import { fmt } from '@/lib/utils'
import type { DayData, SelloutInfo, StockItem } from '@/lib/types'
import { EVENT_TYPES } from '@/lib/eventTypes'
import { computeSellouts } from '@/lib/db'
import { View } from '../AppShell'
import styles from './Dashboard.module.css'

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

function fmtR(n: number) {
  return `R${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

const GENDER_COLORS = { ladies: '#a78bfa', mens: '#4f8ef7', accessories: '#2dd4bf' }
const CAT_PALETTE   = ['#4f8ef7','#a78bfa','#2dd4bf','#34d399','#fbbf24','#fb923c','#f87171','#60a5fa']

export default function Dashboard({ onNavigate }: { onNavigate: (v: View) => void }) {
  const { activeExpo, addStockToExpo, setExpoFieldSize, setExpoEventType, setExpoDate, saveStockNameMap, showToast } = useApp()
  const [selectedDayIdx, setSelectedDayIdx] = useState(0)
  const [productsExpanded, setProductsExpanded] = useState(false)
  const [uploadingStock, setUploadingStock] = useState(false)
  const [editingFieldSize, setEditingFieldSize] = useState(false)
  const [fieldSizeInput, setFieldSizeInput] = useState('')
  const [editingEventType, setEditingEventType] = useState(false)
  const [editingDate, setEditingDate] = useState(false)
  const [dateInput, setDateInput] = useState('')
  const stockFileRef = useRef<HTMLInputElement>(null)

  if (!activeExpo) {
    return <EmptyDashboard onNavigate={onNavigate} />
  }

  const { data, name, importedAt } = activeExpo
  const { summary, days, products } = data

  const peakDay = days.reduce<DayData>((best, d) => d.revenue > best.revenue ? d : best, days[0])
  const selectedDay = days[selectedDayIdx] ?? peakDay
  const avgDayRevenue = summary.totalRevenue / days.length

  // Revenue by day chart
  const dayLabels  = days.map(d => d.label)
  const dayRevenue = days.map(d => d.revenue)
  const dayColors  = days.map(d => d.date === peakDay.date ? 'rgba(79,142,247,0.9)' : 'rgba(79,142,247,0.35)')

  // Hourly chart for selected day
  const hourlyLabels = selectedDay.hourly.map(h => `${String(h.hour).padStart(2,'0')}:00`)
  const hourlyData   = selectedDay.hourly.map(h => h.revenue)
  const hourlyColors = selectedDay.hourly.map(h =>
    h.hour === selectedDay.peakHour ? 'rgba(79,142,247,0.9)' : 'rgba(79,142,247,0.3)'
  )

  // Category doughnut
  const catColors = summary.byCategory.map((_, i) => CAT_PALETTE[i % CAT_PALETTE.length])

  // Gender split
  const genderColors = summary.byGender.map(g => GENDER_COLORS[g.gender as keyof typeof GENDER_COLORS] ?? '#8892a4')
  const genderMax    = Math.max(...summary.byGender.map(g => g.revenue))

  const displayedProducts = productsExpanded ? products : products.slice(0, 10)

  async function handleStockUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !activeExpo) return
    setUploadingStock(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/stocklist', { method: 'POST', body: form })
      if (!res.ok) throw new Error('Failed to parse stocklist')
      const stockItems: StockItem[] = await res.json()
      await addStockToExpo(activeExpo.id, stockItems)
      showToast(`Stocklist loaded — ${stockItems.length} SKUs`, 'success')
    } catch (err) {
      showToast('Failed to load stocklist', 'error')
    } finally {
      setUploadingStock(false)
      if (stockFileRef.current) stockFileRef.current.value = ''
    }
  }

  async function handleFieldSizeSave() {
    if (!activeExpo) return
    const val = parseInt(fieldSizeInput)
    if (!isNaN(val) && val > 0) {
      await setExpoFieldSize(activeExpo.id, val)
      showToast('Field size saved', 'success')
    } else if (fieldSizeInput.trim() === '') {
      await setExpoFieldSize(activeExpo.id, null)
    }
    setEditingFieldSize(false)
  }

  const stockReport = data.stockItems
    ? computeSellouts(data.stockItems, days, products, data.stockNameMap)
    : null
  const sellouts     = stockReport?.sellouts ?? null
  const soldOutCount = sellouts?.filter(s => s.soldOutDay !== null).length ?? 0
  const conflictCount = (sellouts?.filter(s => s.conflict === 'oversold').length ?? 0)
    + (stockReport?.unmatchedSales.length ?? 0)

  const dateRange = days.length > 0
    ? days.length === 1
      ? days[0].fullLabel
      : `${days[0].label} – ${days[days.length - 1].label}`
    : ''

  return (
    <div className={styles.page}>

      {/* ─── Expo Header ─────────────────────────────────────────────────────── */}
      <div className={styles.expoHeader}>
        <div className={styles.expoMeta}>
          <h1 className={styles.expoName}>{name}</h1>
          <div className={styles.expoDetails}>
            {editingDate ? (
              <span className={styles.fieldSizeEdit}>
                <input
                  className={styles.fieldSizeInput}
                  type="text"
                  placeholder={dateRange}
                  value={dateInput}
                  autoFocus
                  style={{ width: 180 }}
                  onChange={e => setDateInput(e.target.value)}
                  onKeyDown={async e => {
                    if (e.key === 'Enter') {
                      if (!activeExpo) return
                      await setExpoDate(activeExpo.id, dateInput.trim() || null)
                      setEditingDate(false)
                    }
                    if (e.key === 'Escape') setEditingDate(false)
                  }}
                  onBlur={async () => {
                    if (!activeExpo) return
                    await setExpoDate(activeExpo.id, dateInput.trim() || null)
                    setEditingDate(false)
                  }}
                />
                <span className={styles.fieldSizeHint}>Enter to save</span>
              </span>
            ) : (
              <button
                className={styles.fieldSizeBtn}
                onClick={() => { setDateInput(data.eventDate ?? dateRange); setEditingDate(true) }}
                title="Edit event date"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                {data.eventDate ?? dateRange}
              </button>
            )}
            <span className={styles.metaDot}>·</span>
            <span>{days.length} day{days.length !== 1 ? 's' : ''}</span>
            <span className={styles.metaDot}>·</span>
            <span>Imported {new Date(importedAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <span className={styles.metaDot}>·</span>
            {editingFieldSize ? (
              <span className={styles.fieldSizeEdit}>
                <input
                  className={styles.fieldSizeInput}
                  type="number"
                  min={1}
                  placeholder="Field size"
                  value={fieldSizeInput}
                  autoFocus
                  onChange={e => setFieldSizeInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleFieldSizeSave(); if (e.key === 'Escape') setEditingFieldSize(false) }}
                  onBlur={handleFieldSizeSave}
                />
                <span className={styles.fieldSizeHint}>participants · Enter to save</span>
              </span>
            ) : (
              <button
                className={styles.fieldSizeBtn}
                onClick={() => { setFieldSizeInput(data.fieldSize?.toString() ?? ''); setEditingFieldSize(true) }}
                title="Set event field size for planning forecasts"
              >
                {data.fieldSize
                  ? <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> {data.fieldSize.toLocaleString()} participants</>
                  : <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg> Add field size</>
                }
              </button>
            )}
            <span className={styles.metaDot}>·</span>
            {/* Event type selector */}
            <div className={styles.eventTypeWrap}>
              <button
                className={styles.fieldSizeBtn}
                onClick={() => setEditingEventType(v => !v)}
                title="Set event type for planning forecasts"
              >
                {data.eventType
                  ? <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> {EVENT_TYPES.find(e => e.id === data.eventType)?.label}</>
                  : <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> Set event type</>
                }
              </button>
              {editingEventType && (
                <div className={styles.eventTypeDropdown}>
                  {EVENT_TYPES.map(et => (
                    <button
                      key={et.id}
                      className={`${styles.eventTypeOption} ${data.eventType === et.id ? styles.eventTypeOptionActive : ''}`}
                      onClick={async () => {
                        await setExpoEventType(activeExpo.id, et.id)
                        setEditingEventType(false)
                      }}
                    >
                      <span className={styles.eventTypeOptionLabel}>{et.label}</span>
                      <span className={styles.eventTypeOptionSub}>{et.description}</span>
                    </button>
                  ))}
                  {data.eventType && (
                    <button
                      className={styles.eventTypeClear}
                      onClick={async () => { await setExpoEventType(activeExpo.id, null); setEditingEventType(false) }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={() => onNavigate('import')}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          Import new file
        </button>
      </div>

      {/* ─── Hero Stats ──────────────────────────────────────────────────────── */}
      <div className={styles.statGrid}>
        <div className={`${styles.statCard} ${styles.blue}`}>
          <div className={styles.statLabel}>Total Revenue</div>
          <div className={styles.statValue}>{fmtR(summary.totalRevenue)}</div>
          <div className={styles.statSub}>{summary.totalTransactions} transactions</div>
        </div>
        <div className={`${styles.statCard} ${styles.green}`}>
          <div className={styles.statLabel}>Units Sold</div>
          <div className={styles.statValue}>{summary.totalUnits.toLocaleString()}</div>
          <div className={styles.statSub}>Across {products.length} products</div>
        </div>
        <div className={`${styles.statCard} ${styles.yellow}`}>
          <div className={styles.statLabel}>Avg per Transaction</div>
          <div className={styles.statValue}>{fmtR(summary.totalRevenue / summary.totalTransactions)}</div>
          <div className={styles.statSub}>{summary.totalTransactions} transactions</div>
        </div>
        <div className={`${styles.statCard} ${styles.teal}`}>
          <div className={styles.statLabel}>Avg per Day</div>
          <div className={styles.statValue}>{fmtR(avgDayRevenue)}</div>
          <div className={styles.statSub}>Over {days.length} day{days.length !== 1 ? 's' : ''}</div>
        </div>
      </div>

      {/* ─── Peak Day Spotlight ──────────────────────────────────────────────── */}
      <div className={styles.peakSpotlight}>
        <div className={styles.peakBadge}>Peak Day</div>
        <div className={styles.peakDay}>{peakDay.fullLabel}</div>
        <div className={styles.peakRevenue}>{fmtR(peakDay.revenue)}</div>
        <div className={styles.peakStats}>
          <span>{peakDay.units} units</span>
          <span className={styles.peakDot}>·</span>
          <span>{peakDay.transactions} transactions</span>
          <span className={styles.peakDot}>·</span>
          <span>Peak hour: {String(peakDay.peakHour).padStart(2,'0')}:00</span>
        </div>
        {days.length > 1 && (
          <div className={styles.peakVsAvg}>
            {((peakDay.revenue / avgDayRevenue - 1) * 100).toFixed(0)}% above average
          </div>
        )}
      </div>

      {/* ─── Revenue by Day ──────────────────────────────────────────────────── */}
      <div className={styles.card}>
        <div className={styles.cardTitle}>Revenue by Day</div>
        <div className={styles.chartWrap}>
          <Bar
            key={`day-rev-${activeExpo.id}`}
            data={{
              labels: dayLabels,
              datasets: [{
                data: dayRevenue,
                backgroundColor: dayColors,
                borderRadius: 8,
                borderSkipped: false,
              }],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: ctx => ` ${fmtR(ctx.raw as number)}` } },
              },
              scales: {
                x: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4', font: { size: 11 } } },
                y: {
                  grid: { color: '#2a3045' },
                  ticks: { color: '#8892a4', font: { size: 11 }, callback: v => 'R' + Number(v).toLocaleString() },
                  beginAtZero: true,
                },
              },
            }}
          />
        </div>
      </div>

      {/* ─── Day Analysis ────────────────────────────────────────────────────── */}
      <div className={styles.sectionTitle}>Daily Breakdown</div>
      <div className={styles.daySelector}>
        {days.map((d, i) => (
          <button
            key={d.date}
            className={`${styles.daySelectorBtn} ${i === selectedDayIdx ? styles.daySelectorActive : ''} ${d.date === peakDay.date ? styles.daySelectorPeak : ''}`}
            onClick={() => setSelectedDayIdx(i)}
          >
            <div className={styles.daySelectorLabel}>{d.label}</div>
            <div className={styles.daySelectorRev}>{fmtR(d.revenue)}</div>
            {d.date === peakDay.date && <div className={styles.peakPill}>Peak</div>}
          </button>
        ))}
      </div>

      <div className={styles.dayAnalysisGrid}>
        <div className={styles.card}>
          <div className={styles.cardTitle}>{selectedDay.fullLabel} — Hourly Revenue</div>
          <div className={styles.chartWrap}>
            <Bar
              key={`hourly-${activeExpo.id}-${selectedDay.date}`}
              data={{
                labels: hourlyLabels,
                datasets: [{
                  data: hourlyData,
                  backgroundColor: hourlyColors,
                  borderRadius: 5,
                  borderSkipped: false,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { callbacks: { label: ctx => ` ${fmtR(ctx.raw as number)}` } },
                },
                scales: {
                  x: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4', font: { size: 10 } } },
                  y: {
                    grid: { color: '#2a3045' },
                    ticks: { color: '#8892a4', font: { size: 10 }, callback: v => 'R' + v },
                    beginAtZero: true,
                  },
                },
              }}
            />
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardTitle}>{selectedDay.fullLabel} — Top Products</div>
          <div className={styles.topProductsList}>
            {selectedDay.topProducts.slice(0, 8).map((p, i) => {
              const maxRev = selectedDay.topProducts[0]?.revenue ?? 1
              const pct = (p.revenue / maxRev) * 100
              const color = GENDER_COLORS[p.gender as keyof typeof GENDER_COLORS] ?? '#8892a4'
              return (
                <div key={p.baseName} className={styles.topProductRow}>
                  <span className={styles.topProductRank}>#{i + 1}</span>
                  <div className={styles.topProductInfo}>
                    <div className={styles.topProductName}>{p.baseName}</div>
                    <div className={styles.topProductBar}>
                      <div className={styles.topProductFill} style={{ width: `${pct}%`, background: color }} />
                    </div>
                  </div>
                  <div className={styles.topProductStats}>
                    <span className={styles.topProductRev}>{fmtR(p.revenue)}</span>
                    <span className={styles.topProductUnits}>{p.units} u</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ─── Category & Gender ───────────────────────────────────────────────── */}
      <div className={styles.sectionTitle}>Overall Split</div>
      <div className={styles.splitGrid}>
        <div className={styles.card}>
          <div className={styles.cardTitle}>Revenue by Category</div>
          <div className={styles.doughnutWrap}>
            <Doughnut
              key={`cat-${activeExpo.id}`}
              data={{
                labels: summary.byCategory.map(c => c.category),
                datasets: [{
                  data: summary.byCategory.map(c => c.revenue),
                  backgroundColor: catColors,
                  borderWidth: 3,
                  borderColor: '#161a23',
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '55%',
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { color: '#8892a4', font: { size: 11 }, padding: 16, boxWidth: 12, boxHeight: 12 },
                  },
                  tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${fmtR(ctx.raw as number)}` } },
                },
              }}
            />
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardTitle}>Revenue by Gender</div>
          <div className={styles.genderList}>
            {summary.byGender
              .sort((a, b) => b.revenue - a.revenue)
              .map(g => {
                const pct = (g.revenue / genderMax) * 100
                const color = GENDER_COLORS[g.gender as keyof typeof GENDER_COLORS] ?? '#8892a4'
                const label = g.gender.charAt(0).toUpperCase() + g.gender.slice(1)
                return (
                  <div key={g.gender} className={styles.genderRow}>
                    <span className={styles.genderLabel}>{label}</span>
                    <div className={styles.genderBarWrap}>
                      <div className={styles.genderBar} style={{ width: `${pct}%`, background: color }} />
                    </div>
                    <div className={styles.genderStats}>
                      <span className={styles.genderRev}>{fmtR(g.revenue)}</span>
                      <span className={styles.genderUnits}>{g.units} u</span>
                    </div>
                  </div>
                )
              })}
          </div>

          {/* Day-by-day comparison table */}
          {days.length > 1 && (
            <div className={styles.dayTable}>
              <div className={styles.dayTableTitle}>Day Comparison</div>
              <table className={styles.tbl}>
                <thead>
                  <tr>
                    <th>Day</th>
                    <th className={styles.tblRight}>Revenue</th>
                    <th className={styles.tblRight}>Units</th>
                    <th className={styles.tblRight}>Txns</th>
                    <th className={styles.tblRight}>Peak Hour</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map(d => (
                    <tr key={d.date} className={d.date === peakDay.date ? styles.tblPeakRow : ''}>
                      <td>{d.label}{d.date === peakDay.date && <span className={styles.tblPeakBadge}>peak</span>}</td>
                      <td className={styles.tblRight}>{fmtR(d.revenue)}</td>
                      <td className={styles.tblRight}>{d.units}</td>
                      <td className={styles.tblRight}>{d.transactions}</td>
                      <td className={styles.tblRight}>{String(d.peakHour).padStart(2,'0')}:00</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ─── Products Table ──────────────────────────────────────────────────── */}
      <div className={styles.sectionTitle}>All Products</div>
      <div className={styles.card}>
        <table className={styles.tbl}>
          <thead>
            <tr>
              <th>#</th>
              <th>Product</th>
              <th>Gender</th>
              <th>Category</th>
              <th className={styles.tblRight}>Units</th>
              <th className={styles.tblRight}>Revenue</th>
              <th className={styles.tblRight}>Avg Price</th>
            </tr>
          </thead>
          <tbody>
            {displayedProducts.map((p, i) => {
              const gColor = GENDER_COLORS[p.gender as keyof typeof GENDER_COLORS] ?? '#8892a4'
              return (
                <tr key={p.baseName}>
                  <td className={styles.tblMuted}>{i + 1}</td>
                  <td className={styles.tblProduct}>{p.baseName}</td>
                  <td>
                    <span className={styles.genderPill} style={{ color: gColor, borderColor: gColor + '44', background: gColor + '18' }}>
                      {p.gender}
                    </span>
                  </td>
                  <td className={styles.tblMuted}>{p.category}</td>
                  <td className={styles.tblRight}>{p.totalUnits}</td>
                  <td className={styles.tblRight}>{fmtR(p.totalRevenue)}</td>
                  <td className={styles.tblRight}>{fmt(p.unitPrice)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {products.length > 10 && (
          <button className={styles.expandBtn} onClick={() => setProductsExpanded(e => !e)}>
            {productsExpanded ? '↑ Show less' : `↓ Show all ${products.length} products`}
          </button>
        )}
      </div>

      {/* ─── Stock Insights ──────────────────────────────────────────────────────── */}
      <div className={styles.sectionTitle}>
        Stock Insights
        <input ref={stockFileRef} type="file" accept=".xlsx,.xls" onChange={handleStockUpload} hidden />
        <button
          className={styles.stockUploadBtn}
          onClick={() => stockFileRef.current?.click()}
          disabled={uploadingStock}
        >
          {uploadingStock ? <span className={styles.stockSpinner} /> : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              {/* Clipboard / inventory icon */}
              <path d="M9 2h6a1 1 0 0 1 1 1v1H8V3a1 1 0 0 1 1-1z"/>
              <rect x="4" y="4" width="16" height="18" rx="2"/>
              <line x1="8" y1="10" x2="16" y2="10"/>
              <line x1="8" y1="14" x2="16" y2="14"/>
              <line x1="8" y1="18" x2="12" y2="18"/>
            </svg>
          )}
          {data.stockItems ? 'Replace stocklist' : 'Upload stocklist'}
        </button>
      </div>

      {!sellouts ? (
        <div className={styles.stockEmpty}>
          Upload your stocklist Excel to see sell-through rates and sold-out times per product
        </div>
      ) : (
        <>
          {/* ── Conflict banner ── */}
          {conflictCount > 0 && (
            <div className={styles.conflictBanner}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <strong>{conflictCount} conflict{conflictCount > 1 ? 's' : ''} detected</strong> — review highlighted rows below
            </div>
          )}

          {/* ── Summary chips ── */}
          <div className={styles.stockSummaryRow}>
            <div className={styles.stockSummaryChip}>
              <span className={styles.stockSummaryVal}>{sellouts.length}</span>
              <span className={styles.stockSummaryLbl}>Products matched</span>
            </div>
            <div className={`${styles.stockSummaryChip} ${styles.stockChipRed}`}>
              <span className={styles.stockSummaryVal}>{soldOutCount}</span>
              <span className={styles.stockSummaryLbl}>Sold out</span>
            </div>
            <div className={styles.stockSummaryChip}>
              <span className={styles.stockSummaryVal}>
                {sellouts.length > 0
                  ? Math.round(sellouts.filter(s => !s.conflict).reduce((a, s) => a + s.sellThroughPct, 0) / Math.max(1, sellouts.filter(s => !s.conflict).length))
                  : 0}%
              </span>
              <span className={styles.stockSummaryLbl}>Avg sell-through</span>
            </div>
            {sellouts.filter(s => s.conflict === 'oversold').length > 0 && (
              <div className={`${styles.stockSummaryChip} ${styles.stockChipConflict}`}>
                <span className={styles.stockSummaryVal}>{sellouts.filter(s => s.conflict === 'oversold').length}</span>
                <span className={styles.stockSummaryLbl}>Oversold</span>
              </div>
            )}
            {stockReport!.unmatchedSales.length > 0 && (
              <div className={`${styles.stockSummaryChip} ${styles.stockChipWarn}`}>
                <span className={styles.stockSummaryVal}>{stockReport!.unmatchedSales.length}</span>
                <span className={styles.stockSummaryLbl}>Untracked sales</span>
              </div>
            )}
            {stockReport!.unmatchedStock.length > 0 && (
              <div className={styles.stockSummaryChip}>
                <span className={styles.stockSummaryVal}>{stockReport!.unmatchedStock.length}</span>
                <span className={styles.stockSummaryLbl}>No sales match</span>
              </div>
            )}
          </div>

          {/* ── Main sell-through table ── */}
          <div className={styles.card}>
            <table className={styles.tbl}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className={styles.tblRight}>Stock taken</th>
                  <th className={styles.tblRight}>Sold</th>
                  <th className={styles.tblRight}>Remaining</th>
                  <th className={styles.tblRight}>Sell-through</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sellouts.map(s => {
                  const pct = s.sellThroughPct
                  const isOversold = s.conflict === 'oversold'
                  const barColor = isOversold ? '#f87171' : pct >= 80 ? '#fbbf24' : '#34d399'
                  return (
                    <tr key={s.baseName} className={isOversold ? styles.tblConflictRow : ''}>
                      <td className={styles.tblProduct}>
                        {isOversold && (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2.5" strokeLinecap="round" style={{marginRight:5,verticalAlign:'middle'}}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                        )}
                        {s.baseName}
                        {s.stockName !== s.baseName && (
                          <span className={styles.stockNameHint}> · {s.stockName}</span>
                        )}
                      </td>
                      <td className={styles.tblRight}>{s.totalStock}</td>
                      <td className={`${styles.tblRight} ${isOversold ? styles.tblConflictVal : ''}`}>
                        {s.totalSold}
                        {isOversold && <span className={styles.overSoldDelta}> +{s.totalSold - s.totalStock}</span>}
                      </td>
                      <td className={`${styles.tblRight} ${isOversold ? styles.tblConflictVal : s.remaining === 0 ? styles.tblDanger : ''}`}>
                        {s.remaining}
                      </td>
                      <td className={styles.tblRight}>
                        <div className={styles.sellThroughCell}>
                          <div className={styles.sellThroughBar}>
                            <div className={styles.sellThroughFill} style={{ width: `${Math.min(100, pct)}%`, background: barColor }} />
                          </div>
                          <span style={{ color: barColor, minWidth: 40, textAlign: 'right' }}>{pct.toFixed(0)}%</span>
                        </div>
                      </td>
                      <td>
                        {isOversold ? (
                          <span className={styles.conflictBadge}>
                            Oversold by {s.totalSold - s.totalStock}
                          </span>
                        ) : s.soldOutDay ? (
                          <span className={styles.soldOutBadge}>Sold out · {s.soldOutDayLabel}</span>
                        ) : (
                          <span className={styles.inStockBadge}>{s.remaining} remaining</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* ── Matching panel ── */}
          {(stockReport!.unmatchedSales.length > 0 || stockReport!.unmatchedStock.length > 0) && (
            <StockMatcher
              unmatchedSales={stockReport!.unmatchedSales}
              unmatchedStock={stockReport!.unmatchedStock}
              existingMap={data.stockNameMap ?? {}}
              onSave={map => saveStockNameMap(activeExpo.id, map)}
            />
          )}
        </>
      )}

    </div>
  )
}

function EmptyDashboard({ onNavigate }: { onNavigate: (v: View) => void }) {
  return (
    <div className={styles.emptyPage}>
      <div className={styles.emptyIcon}>
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </svg>
      </div>
      <h2 className={styles.emptyTitle}>No expo data yet</h2>
      <p className={styles.emptySub}>Import a Yoco &ldquo;Product sales&rdquo; export to see your event analytics here</p>
      <button className={styles.emptyImportBtn} onClick={() => onNavigate('import')}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        Import data
      </button>
    </div>
  )
}
