'use client'
import { useState, useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { View } from '../AppShell'
import styles from './Planning.module.css'

function fmtR(n: number) {
  return `R${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

// ─── Event Types ──────────────────────────────────────────────────────────────

import { EVENT_TYPES, type EventType } from '@/lib/eventTypes'

const CAT_COLOURS: Record<string, string> = {
  footwear:    '#4f8ef7',
  clothing:    '#a78bfa',
  accessories: '#34d399',
  nutrition:   '#fbbf24',
  equipment:   '#f87171',
  other:       '#94a3b8',
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props { onNavigate: (v: View) => void }

export default function Planning({ onNavigate }: Props) {
  const { expos } = useApp()

  const [eventType, setEventType]       = useState<EventType>('general')
  const [eventName, setEventName]       = useState('')
  const [eventDays, setEventDays]       = useState(1)
  const [plannedField, setPlannedField] = useState<number | ''>('')
  const [minAvg, setMinAvg]             = useState(1)
  const [overrides, setOverrides]       = useState<Record<string, number>>({})
  const [copied, setCopied]             = useState(false)
  const [showSizes, setShowSizes]       = useState<string | null>(null)

  const eventDef = EVENT_TYPES.find(e => e.id === eventType)!

  const calibrated = useMemo(() =>
    expos.filter(e => (e.data.fieldSize ?? 0) > 0),
    [expos]
  )

  // Conversion rate — prefer same-event-type expos; fall back to all calibrated
  const conversionRate = useMemo(() => {
    const sameType = calibrated.filter(e => e.data.eventType === eventType)
    const pool = sameType.length > 0 ? sameType : calibrated
    const totalUnits = pool.reduce((s, e) => s + e.data.summary.totalUnits, 0)
    const totalField = pool.reduce((s, e) => s + (e.data.fieldSize ?? 0), 0)
    return totalField > 0 ? totalUnits / totalField : null
  }, [calibrated, eventType])

  const conversionSource = useMemo(() => {
    const sameType = calibrated.filter(e => e.data.eventType === eventType)
    return sameType.length > 0 ? 'same-type' : 'all'
  }, [calibrated, eventType])

  // Aggregate product stats across ALL expos
  const productStats = useMemo(() => {
    const map = new Map<string, {
      totalUnits: number
      expoCount: number
      unitPrice: number
      category: string
      gender: string
      sizeBreakdown: Record<string, number>
    }>()
    for (const expo of expos) {
      for (const p of expo.data.products) {
        const ex = map.get(p.baseName)
        if (ex) {
          ex.totalUnits += p.totalUnits
          ex.expoCount  += 1
          for (const [sz, qty] of Object.entries(p.sizeBreakdown)) {
            ex.sizeBreakdown[sz] = (ex.sizeBreakdown[sz] ?? 0) + qty
          }
        } else {
          map.set(p.baseName, {
            totalUnits: p.totalUnits, expoCount: 1,
            unitPrice: p.unitPrice, category: p.category, gender: p.gender,
            sizeBreakdown: { ...p.sizeBreakdown },
          })
        }
      }
    }
    return map
  }, [expos])

  // Total units across all products (for proportion calculation)
  const grandTotalUnits = useMemo(() =>
    Array.from(productStats.values()).reduce((s, p) => s + p.totalUnits, 0),
    [productStats]
  )

  // Build pack list
  const packItems = useMemo(() => {
    const catW = (cat: string) => eventDef.categoryWeights[cat.toLowerCase()] ?? 0.5

    return Array.from(productStats.entries())
      .map(([baseName, d]) => {
        const avgPerExpo = d.totalUnits / d.expoCount
        const productShare = grandTotalUnits > 0 ? d.totalUnits / grandTotalUnits : 0

        let recommended: number
        if (conversionRate !== null && typeof plannedField === 'number' && plannedField > 0) {
          // Field-size based: field × conversion_rate × product_share × days × category_weight
          recommended = Math.max(1, Math.round(
            plannedField * conversionRate * productShare * eventDays * catW(d.category)
          ))
        } else {
          // Fallback: simple average per expo × days × category weight
          recommended = Math.max(1, Math.round(avgPerExpo * eventDays * catW(d.category)))
        }

        const totalSizeUnits = Object.values(d.sizeBreakdown).reduce((s, v) => s + v, 0)
        const topSizes = Object.entries(d.sizeBreakdown)
          .sort((a, b) => b[1] - a[1])
          .map(([sz, count]) => ({ sz, pct: totalSizeUnits > 0 ? count / totalSizeUnits : 0 }))

        return { baseName, ...d, avgPerExpo, recommended, topSizes, totalSizeUnits }
      })
      .filter(i => i.avgPerExpo >= minAvg)
      .sort((a, b) => b.recommended - a.recommended)
  }, [productStats, grandTotalUnits, eventDef, conversionRate, plannedField, eventDays, minAvg])

  const qty = (baseName: string, fallback: number) => overrides[baseName] ?? fallback
  const totalUnits  = packItems.reduce((s, i) => s + qty(i.baseName, i.recommended), 0)
  const totalRevEst = packItems.reduce((s, i) => s + qty(i.baseName, i.recommended) * i.unitPrice, 0)
  const categoryCounts = packItems.reduce<Record<string, number>>((acc, i) => {
    acc[i.category] = (acc[i.category] ?? 0) + qty(i.baseName, i.recommended); return acc
  }, {})

  function setQty(baseName: string, val: number) {
    setOverrides(prev => ({ ...prev, [baseName]: Math.max(0, val) }))
  }

  async function handleCopy() {
    const header = [
      `PACK LIST${eventName ? ` — ${eventName}` : ''}`,
      `Event: ${eventDef.label}  |  Duration: ${eventDays} day${eventDays > 1 ? 's' : ''}${typeof plannedField === 'number' ? `  |  Field size: ${plannedField.toLocaleString()}` : ''}`,
      conversionRate !== null ? `Conversion rate: ${(conversionRate * 100).toFixed(2)}% (${calibrated.length} expo${calibrated.length > 1 ? 's' : ''} calibrated)` : '',
      '',
      ['Product', 'Category', 'Qty', 'Top sizes', 'Est. Revenue'].join('\t'),
    ]
    const rows = packItems.map(i => {
      const q = qty(i.baseName, i.recommended)
      const sizes = i.topSizes.slice(0, 3).map(s => `${s.sz}:${Math.max(1, Math.round(s.pct * q))}`).join('  ')
      return [i.baseName, i.category, q, sizes, `R${Math.round(q * i.unitPrice)}`].join('\t')
    })
    const footer = ['', `TOTAL\t\t${totalUnits}\t\t${fmtR(totalRevEst)}`]
    await navigator.clipboard.writeText([...header, ...rows, ...footer].join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // ─── Empty state ─────────────────────────────────────────────────────────────

  if (expos.length === 0) {
    return (
      <div className={styles.page}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Planning</h1>
          <p className={styles.pageSubtitle}>Forecast what to take to your next event</p>
        </div>
        <div className={styles.emptyState}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" className={styles.emptyIcon}>
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
            <line x1="8" y1="14" x2="13" y2="14"/><line x1="8" y1="17" x2="11" y2="17"/>
          </svg>
          <p className={styles.emptyTitle}>No expo data yet</p>
          <p className={styles.emptySub}>Import at least one Yoco export to generate a pack forecast based on your real sales history.</p>
          <button className={styles.emptyBtn} onClick={() => onNavigate('import')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Import expo data
          </button>
        </div>
      </div>
    )
  }

  // ─── Main ─────────────────────────────────────────────────────────────────────

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Planning</h1>
        <p className={styles.pageSubtitle}>
          Forecast recommended stock for your next event · based on {expos.length} expo{expos.length > 1 ? 's' : ''} of sales history
        </p>
      </div>

      {/* ─── Step 1: Calibration status ── */}
      <div className={styles.stepSection}>
        <div className={styles.stepLabel}>
          <span className={`${styles.stepBadge} ${calibrated.length > 0 ? styles.stepBadgeDone : ''}`}>1</span>
          Calibrate — record past event field sizes
        </div>
        <p className={styles.stepHint}>
          Set the field size (registered participants) for each expo on its Dashboard page.
          This lets us compute your conversion rate: units sold per participant.
        </p>

        <div className={styles.calibrateGrid}>
          {expos.map(expo => {
            const fs = expo.data.fieldSize
            const et = expo.data.eventType
            const rate = fs && fs > 0 ? expo.data.summary.totalUnits / fs : null
            const isMatch = et === eventType
            return (
              <div key={expo.id} className={`${styles.calibrateRow} ${!fs ? styles.calibrateRowMissing : ''} ${isMatch ? styles.calibrateRowMatch : ''}`}>
                <div className={styles.calibrateExpoName}>{expo.name}</div>
                <div className={styles.calibrateUnits}>{expo.data.summary.totalUnits.toLocaleString()} units sold</div>
                <div className={styles.calibrateFieldSize}>
                  {fs ? (
                    <span className={styles.calibrateSet}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                      {fs.toLocaleString()} participants
                    </span>
                  ) : (
                    <span className={styles.calibrateMissing}>No field size — set on Dashboard</span>
                  )}
                </div>
                <div className={styles.calibrateEventType}>
                  {et
                    ? <span className={`${styles.etBadge} ${isMatch ? styles.etBadgeMatch : ''}`}>{EVENT_TYPES.find(e => e.id === et)?.label}</span>
                    : <span className={styles.calibrateMissing}>No type — set on Dashboard</span>
                  }
                </div>
                {rate !== null ? (
                  <div className={styles.calibrateRate}>
                    <span className={styles.calibrateRateVal}>{(rate * 100).toFixed(2)}%</span>
                    <span className={styles.calibrateRateLbl}>conversion</span>
                  </div>
                ) : (
                  <div className={styles.calibrateRateEmpty}>—</div>
                )}
              </div>
            )
          })}
        </div>

        {conversionRate !== null && (
          <div className={styles.conversionBanner}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            {conversionSource === 'same-type'
              ? <>Using {calibrated.filter(e => e.data.eventType === eventType).length} same-type expo{calibrated.filter(e => e.data.eventType === eventType).length > 1 ? 's' : ''} for conversion rate:</>
              : <>Avg across all {calibrated.length} calibrated expo{calibrated.length > 1 ? 's' : ''} (no same-type match):</>
            }
            &nbsp;<strong>{(conversionRate * 100).toFixed(2)}%</strong>
            &nbsp;·&nbsp;{conversionRate.toFixed(3)} units per participant
          </div>
        )}
      </div>

      {/* ─── Step 2: Plan next event ── */}
      <div className={styles.stepSection}>
        <div className={styles.stepLabel}>
          <span className={`${styles.stepBadge} ${typeof plannedField === 'number' && plannedField > 0 ? styles.stepBadgeDone : ''}`}>2</span>
          Plan your next event
        </div>

        <div className={styles.setupGrid}>
          {/* Details */}
          <div className={styles.card}>
            <div className={styles.cardTitle}>Event Details</div>

            <div className={styles.field}>
              <label className={styles.fieldLabel}>Event name <span className={styles.optional}>(optional)</span></label>
              <input
                className={styles.input} type="text"
                placeholder="e.g. Cape Epic 2027"
                value={eventName} onChange={e => setEventName(e.target.value)} maxLength={60}
              />
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Duration (days)</label>
                <input
                  className={styles.input} type="number" min={1} max={30}
                  value={eventDays}
                  onChange={e => setEventDays(Math.max(1, parseInt(e.target.value) || 1))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>
                  Field size
                  {conversionRate === null && <span className={styles.fieldLabelHint}> · calibrate above first</span>}
                </label>
                <input
                  className={`${styles.input} ${conversionRate !== null ? styles.inputHighlight : ''}`}
                  type="number" min={1}
                  placeholder="e.g. 5000"
                  value={plannedField}
                  onChange={e => setPlannedField(e.target.value === '' ? '' : parseInt(e.target.value))}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.fieldLabel}>Min avg sold/expo (filter)</label>
              <input
                className={styles.input} type="number" min={0}
                value={minAvg}
                onChange={e => setMinAvg(Math.max(0, parseFloat(e.target.value) || 0))}
              />
            </div>

            {conversionRate !== null && typeof plannedField === 'number' && plannedField > 0 && (
              <div className={styles.forecastNote}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                Forecasting {Math.round(plannedField * conversionRate * eventDays).toLocaleString()} total units across {eventDays} day{eventDays > 1 ? 's' : ''}
                &nbsp;·&nbsp;{plannedField.toLocaleString()} participants × {(conversionRate * 100).toFixed(2)}% rate
              </div>
            )}
            {conversionRate === null && (
              <div className={styles.forecastNoteWarn}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                No calibrated expos yet — using simple average per expo as fallback
              </div>
            )}
          </div>

          {/* Event type */}
          <div className={styles.card}>
            <div className={styles.cardTitle}>Event Type</div>
            <p className={styles.cardSub}>Adjusts category weights — e.g. trail running boosts footwear, road cycling boosts nutrition</p>
            <div className={styles.eventTypeGrid}>
              {EVENT_TYPES.map(et => (
                <button
                  key={et.id}
                  className={`${styles.eventChip} ${eventType === et.id ? styles.eventChipActive : ''}`}
                  onClick={() => setEventType(et.id)}
                >
                  <span className={styles.eventChipLabel}>{et.label}</span>
                  <span className={styles.eventChipSub}>{et.description}</span>
                </button>
              ))}
            </div>
            <div className={styles.genderHint}>
              <span className={styles.genderLabel}>Expected buyer split</span>
              <div className={styles.genderBar}>
                <div className={styles.genderMens}  style={{ width: `${eventDef.genderSplit.mens * 100}%` }}>
                  {Math.round(eventDef.genderSplit.mens * 100)}% Mens
                </div>
                <div className={styles.genderLadies} style={{ width: `${eventDef.genderSplit.ladies * 100}%` }}>
                  {Math.round(eventDef.genderSplit.ladies * 100)}% Ladies
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Step 3: Pack list ── */}
      <div className={styles.stepSection}>
        <div className={styles.stepLabel}>
          <span className={`${styles.stepBadge} ${packItems.length > 0 ? styles.stepBadgeDone : ''}`}>3</span>
          Recommended Pack List
        </div>

        {/* Summary chips */}
        <div className={styles.summaryRow}>
          <div className={styles.summaryChip}>
            <span className={styles.summaryVal}>{packItems.length}</span>
            <span className={styles.summaryLbl}>Products</span>
          </div>
          <div className={styles.summaryChip}>
            <span className={styles.summaryVal}>{totalUnits.toLocaleString()}</span>
            <span className={styles.summaryLbl}>Total units</span>
          </div>
          <div className={styles.summaryChip}>
            <span className={styles.summaryVal}>{fmtR(totalRevEst)}</span>
            <span className={styles.summaryLbl}>Est. revenue</span>
          </div>
          {Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([cat, n]) => (
            <div key={cat} className={styles.summaryChip} style={{ borderColor: CAT_COLOURS[cat] ?? 'var(--border)' }}>
              <span className={styles.summaryVal} style={{ color: CAT_COLOURS[cat] }}>{n}</span>
              <span className={styles.summaryLbl}>{cat}</span>
            </div>
          ))}
        </div>

        <div className={styles.card}>
          <div className={styles.tableTopRow}>
            <div className={styles.cardTitle}>
              {eventName || 'Pack List'}
              {Object.keys(overrides).length > 0 && (
                <button className={styles.resetBtn} onClick={() => setOverrides({})}>Reset overrides</button>
              )}
            </div>
            <button className={styles.copyBtn} onClick={handleCopy} disabled={packItems.length === 0}>
              {copied ? (
                <><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> Copied!</>
              ) : (
                <><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy list</>
              )}
            </button>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.tbl}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className={styles.tblCenter}>Avg / expo</th>
                  <th className={styles.tblCenter}>Recommended qty</th>
                  <th>Top sizes</th>
                  <th className={styles.tblRight}>Est. Revenue</th>
                </tr>
              </thead>
              <tbody>
                {packItems.map(item => {
                  const q = qty(item.baseName, item.recommended)
                  const isOverridden = overrides[item.baseName] !== undefined
                  const catColor = CAT_COLOURS[item.category] ?? '#94a3b8'
                  const expanded = showSizes === item.baseName
                  const topSizes = item.topSizes.slice(0, 4)

                  return (
                    <tr key={item.baseName} className={q === 0 ? styles.rowDimmed : ''}>
                      <td className={styles.tblProduct}>{item.baseName}</td>
                      <td>
                        <span className={styles.catBadge} style={{ color: catColor, borderColor: catColor }}>
                          {item.category}
                        </span>
                      </td>
                      <td className={styles.tblCenter}>
                        <span className={styles.avgVal}>{item.avgPerExpo.toFixed(1)}</span>
                      </td>
                      <td className={styles.tblCenter}>
                        <div className={styles.qtyCell}>
                          <button className={styles.qtyAdj} onClick={() => setQty(item.baseName, q - 1)}>−</button>
                          <input
                            className={`${styles.qtyInput} ${isOverridden ? styles.qtyOverridden : ''}`}
                            type="number" min={0} value={q}
                            onChange={e => setQty(item.baseName, parseInt(e.target.value) || 0)}
                          />
                          <button className={styles.qtyAdj} onClick={() => setQty(item.baseName, q + 1)}>+</button>
                        </div>
                      </td>
                      <td>
                        <div className={styles.sizesCell}>
                          {topSizes.map(s => (
                            <span key={s.sz} className={styles.sizeChip}>
                              {s.sz}&nbsp;<span className={styles.sizeQty}>{Math.max(1, Math.round(s.pct * q))}</span>
                            </span>
                          ))}
                          {item.topSizes.length > 4 && (
                            <button className={styles.sizesMore} onClick={() => setShowSizes(expanded ? null : item.baseName)}>
                              {expanded ? 'less' : `+${item.topSizes.length - 4} more`}
                            </button>
                          )}
                        </div>
                        {expanded && (
                          <div className={styles.sizesExpanded}>
                            {item.topSizes.slice(4).map(s => (
                              <span key={s.sz} className={styles.sizeChip}>
                                {s.sz}&nbsp;<span className={styles.sizeQty}>{Math.max(1, Math.round(s.pct * q))}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={styles.tblRight}>{fmtR(q * item.unitPrice)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className={styles.totalRow}>
                  <td colSpan={3}>Total</td>
                  <td className={styles.tblCenter}><strong>{totalUnits}</strong></td>
                  <td />
                  <td className={styles.tblRight}><strong>{fmtR(totalRevEst)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
