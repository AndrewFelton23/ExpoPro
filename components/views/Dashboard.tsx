'use client'
import { useState } from 'react'
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  ArcElement, Tooltip, Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'
import { useApp } from '@/context/AppContext'
import { fmt } from '@/lib/utils'
import type { DayData } from '@/lib/types'
import { View } from '../AppShell'
import styles from './Dashboard.module.css'

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

function fmtR(n: number) {
  return `R${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

const GENDER_COLORS = { ladies: '#a78bfa', mens: '#4f8ef7', accessories: '#2dd4bf' }
const CAT_PALETTE   = ['#4f8ef7','#a78bfa','#2dd4bf','#34d399','#fbbf24','#fb923c','#f87171','#60a5fa']

export default function Dashboard({ onNavigate }: { onNavigate: (v: View) => void }) {
  const { activeExpo } = useApp()
  const [selectedDayIdx, setSelectedDayIdx] = useState(0)
  const [productsExpanded, setProductsExpanded] = useState(false)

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
            <span>{dateRange}</span>
            <span className={styles.metaDot}>·</span>
            <span>{days.length} day{days.length !== 1 ? 's' : ''}</span>
            <span className={styles.metaDot}>·</span>
            <span>Imported {new Date(importedAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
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
              data={{
                labels: summary.byCategory.map(c => c.category),
                datasets: [{
                  data: summary.byCategory.map(c => c.revenue),
                  backgroundColor: catColors,
                  borderWidth: 2,
                  borderColor: 'var(--bg-surface)',
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
                plugins: {
                  legend: {
                    position: 'right',
                    labels: { color: '#8892a4', font: { size: 11 }, padding: 12, usePointStyle: true, pointStyleWidth: 8 },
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
