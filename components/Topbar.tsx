'use client'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/context/AppContext'
import styles from './Topbar.module.css'

export default function Topbar() {
  const { expos, activeExpo, setActiveExpoId, renameExpo, deleteExpo, showToast, user, signOut } = useApp()
  const [clock, setClock] = useState('')
  const [open, setOpen] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const dropRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  function startRename() {
    if (!activeExpo) return
    setNameInput(activeExpo.name)
    setEditingName(true)
    setOpen(false)
  }

  function commitRename() {
    if (!activeExpo) return
    const trimmed = nameInput.trim()
    if (trimmed && trimmed !== activeExpo.name) {
      renameExpo(activeExpo.id, trimmed)
      showToast('Expo renamed', 'success')
    }
    setEditingName(false)
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this expo and all its data?')) return
    deleteExpo(id)
    showToast('Expo deleted', 'success')
    setOpen(false)
  }

  const sortedExpos = [...expos].sort((a, b) => b.importedAt - a.importedAt)

  return (
    <header className={styles.topbar}>
      <div className={styles.logo}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </svg>
        ExpoPro
      </div>
      <div className={styles.spacer} />

      {/* Expo switcher */}
      <div className={styles.expoSelector} ref={dropRef}>
        {editingName ? (
          <input
            className={styles.expoNameInput}
            autoFocus
            value={nameInput}
            onChange={e => setNameInput(e.target.value)}
            onBlur={commitRename}
            onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditingName(false) }}
          />
        ) : (
          <button
            className={`${styles.expoToggle} ${open ? styles.expoToggleOpen : ''}`}
            onClick={() => setOpen(o => !o)}
            title={activeExpo ? 'Switch expo' : 'No expo loaded'}
          >
            <span className={styles.expoToggleName}>
              {activeExpo ? activeExpo.name : 'No expo'}
            </span>
            {expos.length > 0 && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            )}
          </button>
        )}

        {open && expos.length > 0 && (
          <div className={styles.expoDropdown}>
            <div className={styles.expoDropHeader}>Expos</div>
            {sortedExpos.map(e => (
              <div
                key={e.id}
                className={`${styles.expoDropItem} ${e.id === activeExpo?.id ? styles.expoDropActive : ''}`}
              >
                <button
                  className={styles.expoDropName}
                  onClick={() => { setActiveExpoId(e.id); setOpen(false) }}
                >
                  <span>{e.name}</span>
                  <span className={styles.expoDropMeta}>
                    {e.data.days.length} day{e.data.days.length !== 1 ? 's' : ''} · {new Date(e.importedAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                  </span>
                </button>
                <div className={styles.expoDropActions}>
                  <button className={styles.expoDropBtn} title="Rename" onClick={() => { setActiveExpoId(e.id); setOpen(false); setTimeout(startRename, 50) }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button className={`${styles.expoDropBtn} ${styles.expoDropDel}`} title="Delete" onClick={() => handleDelete(e.id)}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.clock}>{clock}</div>

      {/* User menu */}
      <div className={styles.userMenu}>
        <span className={styles.userEmail}>{user?.email}</span>
        <button className={styles.signOutBtn} onClick={signOut} title="Sign out">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>
    </header>
  )
}
