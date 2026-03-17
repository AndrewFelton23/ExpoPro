'use client'
import { useApp } from '@/context/AppContext'
import { fmt } from '@/lib/utils'
import { View } from './AppShell'
import styles from './Sidebar.module.css'

interface Props {
  current: View
  onNavigate: (v: View) => void
}

const NAV_ITEMS: { view: View; label: string; icon: React.ReactNode }[] = [
  {
    view: 'dashboard',
    label: 'Dashboard',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
  },
  {
    view: 'products',
    label: 'Products',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 3H8a2 2 0 0 0-2 2v2h12V5a2 2 0 0 0-2-2z"/></svg>
  },
  {
    view: 'import',
    label: 'Import',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
  },
  {
    view: 'planning',
    label: 'Planning',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="13" y2="14"/><line x1="8" y1="17" x2="11" y2="17"/></svg>
  },
]

export default function Sidebar({ current, onNavigate }: Props) {
  const { activeExpo } = useApp()
  const summary = activeExpo?.data.summary

  return (
    <nav className={styles.sidebar}>
      {NAV_ITEMS.map(item => (
        <button
          key={item.view}
          className={`${styles.navItem} ${current === item.view ? styles.active : ''}`}
          onClick={() => onNavigate(item.view)}
        >
          {item.icon}
          <span className={styles.navLabel}>{item.label}</span>
        </button>
      ))}
      <div className={styles.footer}>
        {summary ? (
          <>
            <div className={styles.stat}>Revenue: <span>{fmt(summary.totalRevenue)}</span></div>
            <div className={styles.stat}>Units: <span>{summary.totalUnits}</span></div>
            <div className={styles.stat}>Transactions: <span>{summary.totalTransactions}</span></div>
          </>
        ) : (
          <div className={styles.stat} style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>No expo loaded</div>
        )}
      </div>
    </nav>
  )
}
