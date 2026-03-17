'use client'
import { useState } from 'react'
import styles from './StockMatcher.module.css'

interface Props {
  unmatchedSales:  string[]   // product names from Yoco with no stock match
  unmatchedStock:  string[]   // stock names with no sales match
  existingMap:     Record<string, string>  // salesName → stockName already saved
  onSave: (map: Record<string, string>) => Promise<void>
}

export default function StockMatcher({ unmatchedSales, unmatchedStock, existingMap, onSave }: Props) {
  // pending = additions made in this session (salesName → stockName)
  const [pending, setPending]       = useState<Record<string, string>>({})
  const [selectedSale, setSelectedSale] = useState<string | null>(null)
  const [selectedStock, setSelectedStock] = useState<string | null>(null)
  const [saving, setSaving]         = useState(false)

  // Combined map = existing + pending
  const combined: Record<string, string> = { ...existingMap, ...pending }

  // Items still unmatched after applying combined map
  const usedStock  = new Set(Object.values(combined))
  const usedSales  = new Set(Object.keys(combined))
  const freeSales  = unmatchedSales.filter(n => !usedSales.has(n))
  const freeStock  = unmatchedStock.filter(n => !usedStock.has(n))

  // Pairs to display (existing + pending, keyed by salesName)
  const pairs = Object.entries(combined)

  function handleSelectSale(name: string) {
    if (selectedStock) {
      // Complete the pair
      setPending(prev => ({ ...prev, [name]: selectedStock }))
      setSelectedSale(null)
      setSelectedStock(null)
    } else {
      setSelectedSale(prev => prev === name ? null : name)
    }
  }

  function handleSelectStock(name: string) {
    if (selectedSale) {
      // Complete the pair
      setPending(prev => ({ ...prev, [selectedSale]: name }))
      setSelectedSale(null)
      setSelectedStock(null)
    } else {
      setSelectedStock(prev => prev === name ? null : name)
    }
  }

  function removePair(salesName: string) {
    // If it's a pending match, remove from pending
    if (pending[salesName] !== undefined) {
      setPending(prev => { const n = { ...prev }; delete n[salesName]; return n })
    } else {
      // Existing match — mark for removal by adding a tombstone (empty string)
      setPending(prev => ({ ...prev, [salesName]: '' }))
    }
    if (selectedSale === salesName) setSelectedSale(null)
  }

  async function handleSave() {
    setSaving(true)
    // Build final map: existing overridden by pending, tombstones (empty string) removed
    const final: Record<string, string> = {}
    for (const [k, v] of Object.entries(existingMap)) {
      if (pending[k] !== '') final[k] = v
    }
    for (const [k, v] of Object.entries(pending)) {
      if (v !== '') final[k] = v
    }
    await onSave(final)
    setPending({})
    setSaving(false)
  }

  const hasPending = Object.keys(pending).length > 0

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div className={styles.title}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
          Match items manually
        </div>
        <p className={styles.hint}>
          Click an item from each column to pair them. Matched items are included in sell-through calculations.
        </p>
      </div>

      <div className={styles.columns}>
        {/* ── Unmatched Sales ── */}
        <div className={styles.column}>
          <div className={styles.colHeader}>
            <span className={styles.colBadgeWarn}>{freeSales.length}</span>
            Sold · not in stocklist
          </div>
          {freeSales.length === 0 ? (
            <div className={styles.colEmpty}>All matched</div>
          ) : (
            freeSales.map(name => (
              <button
                key={name}
                className={`${styles.item} ${styles.itemSale} ${selectedSale === name ? styles.itemSelected : ''}`}
                onClick={() => handleSelectSale(name)}
              >
                {name}
                {selectedSale === name && <span className={styles.selectHint}>← select stock →</span>}
              </button>
            ))
          )}
        </div>

        {/* ── Arrow ── */}
        <div className={styles.arrowCol}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--border)" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </div>

        {/* ── Unmatched Stock ── */}
        <div className={styles.column}>
          <div className={styles.colHeader}>
            <span className={styles.colBadge}>{freeStock.length}</span>
            In stocklist · no sales
          </div>
          {freeStock.length === 0 ? (
            <div className={styles.colEmpty}>All matched</div>
          ) : (
            freeStock.map(name => (
              <button
                key={name}
                className={`${styles.item} ${styles.itemStock} ${selectedStock === name ? styles.itemSelected : ''}`}
                onClick={() => handleSelectStock(name)}
              >
                {name}
                {selectedStock === name && <span className={styles.selectHint}>← select sale →</span>}
              </button>
            ))
          )}
        </div>
      </div>

      {/* ── Matched Pairs ── */}
      {pairs.length > 0 && (
        <div className={styles.pairs}>
          <div className={styles.pairsTitle}>Matched pairs</div>
          {pairs.map(([salesName, stockName]) => {
            const isRemoved = pending[salesName] === ''
            if (isRemoved) return null
            const isNew = pending[salesName] !== undefined && pending[salesName] !== ''
            return (
              <div key={salesName} className={`${styles.pair} ${isNew ? styles.pairNew : ''}`}>
                <span className={styles.pairSale}>{salesName}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                <span className={styles.pairStock}>{stockName}</span>
                <button className={styles.pairRemove} onClick={() => removePair(salesName)} title="Remove match">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Save ── */}
      {hasPending && (
        <div className={styles.saveRow}>
          <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : (
              <><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> Save matches</>
            )}
          </button>
          <button className={styles.cancelBtn} onClick={() => { setPending({}); setSelectedSale(null); setSelectedStock(null) }}>
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}
