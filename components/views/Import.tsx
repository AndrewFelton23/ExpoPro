'use client'
import { useState, useRef, useCallback } from 'react'
import type { ProcessedData } from '@/lib/types'
import { useApp } from '@/context/AppContext'
import { genId } from '@/lib/utils'
import { View } from '../AppShell'
import styles from './Import.module.css'

function fmtR(n: number) {
  return `R${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

type SaveMode = 'new' | 'overwrite' | 'merge'

interface Props {
  onNavigate: (v: View) => void
}

export default function Import({ onNavigate }: Props) {
  const { expos, saveExpo, showToast, addProduct, products: existingProducts } = useApp()

  const [dragging, setDragging] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [result, setResult]     = useState<ProcessedData | null>(null)
  const [fileName, setFileName] = useState('')

  // Save panel state
  const [saveMode, setSaveMode]       = useState<SaveMode>('new')
  const [newExpoName, setNewExpoName] = useState('')
  const [targetExpoId, setTargetExpoId] = useState('')
  const [saving, setSaving]           = useState(false)

  const fileRef = useRef<HTMLInputElement>(null)
  const newIdRef = useRef(genId())

  const processFile = useCallback(async (file: File) => {
    setError(null)
    setResult(null)
    setLoading(true)
    setFileName(file.name)
    newIdRef.current = genId()

    const form = new FormData()
    form.append('file', file)

    try {
      const res = await fetch('/api/analyse', { method: 'POST', body: form })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.error || `HTTP ${res.status}`)
      }
      const data: ProcessedData = await res.json()
      setResult(data)

      // Default: suggest a name from the file
      const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ')
      setNewExpoName(base)

      // Default save mode depends on whether expos exist
      if (expos.length === 0) {
        setSaveMode('new')
      } else {
        setSaveMode('new')
        setTargetExpoId(expos[0]?.id ?? '')
      }
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [expos])

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) processFile(file)
  }

  async function handleSave() {
    if (!result) return
    setSaving(true)

    const id   = saveMode === 'new' ? newIdRef.current : targetExpoId
    const name = saveMode === 'new' ? (newExpoName.trim() || 'Untitled Expo') : (expos.find(e => e.id === targetExpoId)?.name ?? 'Expo')

    // Auto-add new products from this file
    const existingNames = new Set(existingProducts.map(p => p.name.toLowerCase()))
    let added = 0
    for (const p of result.products) {
      if (!existingNames.has(p.baseName.toLowerCase())) {
        await addProduct({ name: p.baseName, price: p.unitPrice, category: mapCategory(p.category) })
        added++
      }
    }

    await saveExpo(id, name, result, saveMode)

    setSaving(false)
    showToast(`Expo "${name}" saved${added > 0 ? ` · ${added} product${added > 1 ? 's' : ''} added` : ''}`, 'success')
    onNavigate('dashboard')
  }

  const sortedExpos = [...expos].sort((a, b) => b.importedAt - a.importedAt)

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Import Yoco Data</h1>
        <p className={styles.pageSubtitle}>Upload a Yoco &ldquo;Product sales&rdquo; Excel export to analyse your expo results</p>
      </div>

      {/* Drop Zone */}
      {!result && !loading && (
        <div
          className={`${styles.dropZone} ${dragging ? styles.dropZoneDrag : ''}`}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
        >
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={onFileChange} hidden />
          <div className={styles.dropIcon}>
            {/* Card / POS machine icon */}
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              {/* Machine body */}
              <rect x="4" y="2" width="16" height="20" rx="2"/>
              {/* Screen */}
              <rect x="6.5" y="4.5" width="11" height="6" rx="1" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1"/>
              {/* Card slot */}
              <line x1="7" y1="13.5" x2="17" y2="13.5"/>
              {/* Keypad dots */}
              <circle cx="8.5" cy="16" r="0.7" fill="currentColor"/>
              <circle cx="12" cy="16" r="0.7" fill="currentColor"/>
              <circle cx="15.5" cy="16" r="0.7" fill="currentColor"/>
              <circle cx="8.5" cy="18.5" r="0.7" fill="currentColor"/>
              <circle cx="12" cy="18.5" r="0.7" fill="currentColor"/>
              <circle cx="15.5" cy="18.5" r="0.7" fill="currentColor"/>
            </svg>
          </div>
          <div className={styles.dropTitle}>{dragging ? 'Drop to import' : 'Drop your Yoco export here'}</div>
          <div className={styles.dropSub}>or click to browse · .xlsx / .xls</div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className={styles.loadingWrap}>
          <div className={styles.spinner} />
          <div className={styles.loadingText}>Analysing <strong>{fileName}</strong>…</div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={styles.errorCard}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          {error}
          <button className={styles.retryBtn} onClick={() => { setError(null); setResult(null) }}>Try again</button>
        </div>
      )}

      {/* Results + Save Panel */}
      {result && !loading && (
        <div className={styles.resultGrid}>

          {/* Preview summary */}
          <div className={styles.previewCard}>
            <div className={styles.previewHeader}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              {fileName}
            </div>

            <div className={styles.previewStats}>
              <div className={styles.previewStat}>
                <div className={styles.previewVal}>{fmtR(result.summary.totalRevenue)}</div>
                <div className={styles.previewLbl}>Total Revenue</div>
              </div>
              <div className={styles.previewStat}>
                <div className={styles.previewVal}>{result.summary.totalUnits.toLocaleString()}</div>
                <div className={styles.previewLbl}>Units Sold</div>
              </div>
              <div className={styles.previewStat}>
                <div className={styles.previewVal}>{result.summary.totalTransactions.toLocaleString()}</div>
                <div className={styles.previewLbl}>Transactions</div>
              </div>
              <div className={styles.previewStat}>
                <div className={styles.previewVal}>{result.days.length}</div>
                <div className={styles.previewLbl}>{result.days.length === 1 ? 'Day' : 'Days'}</div>
              </div>
            </div>

            {result.days.length > 0 && (
              <div className={styles.previewDays}>
                {result.days.map(d => (
                  <div key={d.date} className={styles.previewDayRow}>
                    <span className={styles.previewDayLabel}>{d.label}</span>
                    <div className={styles.previewDayBar}>
                      <div
                        className={styles.previewDayFill}
                        style={{ width: `${(d.revenue / Math.max(...result.days.map(x => x.revenue))) * 100}%` }}
                      />
                    </div>
                    <span className={styles.previewDayRev}>{fmtR(d.revenue)}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              className={styles.retryBtn}
              style={{ marginTop: 16 }}
              onClick={() => { setResult(null); setError(null) }}
            >
              ← Import different file
            </button>
          </div>

          {/* Save panel */}
          <div className={styles.saveCard}>
            <div className={styles.saveTitle}>Save as Expo</div>

            <div className={styles.saveModes}>
              <label className={`${styles.saveModeOpt} ${saveMode === 'new' ? styles.saveModeActive : ''}`}>
                <input type="radio" name="saveMode" value="new" checked={saveMode === 'new'} onChange={() => setSaveMode('new')} />
                <div>
                  <div className={styles.saveModeLabel}>New expo</div>
                  <div className={styles.saveModeSub}>Create a new entry for this event</div>
                </div>
              </label>

              {expos.length > 0 && (
                <>
                  <label className={`${styles.saveModeOpt} ${saveMode === 'overwrite' ? styles.saveModeActive : ''}`}>
                    <input type="radio" name="saveMode" value="overwrite" checked={saveMode === 'overwrite'} onChange={() => setSaveMode('overwrite')} />
                    <div>
                      <div className={styles.saveModeLabel}>Replace existing</div>
                      <div className={styles.saveModeSub}>Overwrite all data for a saved expo</div>
                    </div>
                  </label>
                  <label className={`${styles.saveModeOpt} ${saveMode === 'merge' ? styles.saveModeActive : ''}`}>
                    <input type="radio" name="saveMode" value="merge" checked={saveMode === 'merge'} onChange={() => setSaveMode('merge')} />
                    <div>
                      <div className={styles.saveModeLabel}>Add to existing</div>
                      <div className={styles.saveModeSub}>Merge new days into an existing expo</div>
                    </div>
                  </label>
                </>
              )}
            </div>

            {saveMode === 'new' ? (
              <div className={styles.saveField}>
                <label className={styles.saveLabel}>Expo name</label>
                <input
                  className={styles.saveInput}
                  type="text"
                  placeholder="e.g. Cape Town Cycle Tour 2026"
                  value={newExpoName}
                  onChange={e => setNewExpoName(e.target.value)}
                  maxLength={60}
                />
              </div>
            ) : (
              <div className={styles.saveField}>
                <label className={styles.saveLabel}>Select expo</label>
                <select
                  className={styles.saveSelect}
                  value={targetExpoId}
                  onChange={e => setTargetExpoId(e.target.value)}
                >
                  {sortedExpos.map(e => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </div>
            )}

            <button
              className={styles.saveBtn}
              onClick={handleSave}
              disabled={saving || (saveMode === 'new' && !newExpoName.trim()) || (saveMode !== 'new' && !targetExpoId)}
            >
              {saving ? (
                <><span className={styles.saveBtnSpinner} /> Saving…</>
              ) : (
                <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> Save &amp; view dashboard</>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function mapCategory(yocoCategory: string): import('@/lib/types').Category {
  const c = yocoCategory.toUpperCase()
  if (c === 'FOOTWEAR') return 'footwear'
  if (c === 'CYCLING') return 'clothing'
  if (c === 'CYCLING EQ') return 'equipment'
  if (c === 'PERFORM' || c === 'ACCESSORIES' || c === 'ACCESS') return 'accessories'
  if (c === 'NUTRITION') return 'nutrition'
  return 'other'
}
