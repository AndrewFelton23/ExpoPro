'use client'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import styles from './AppShell.module.css'
import Topbar from './Topbar'
import Sidebar from './Sidebar'
import Dashboard from './views/Dashboard'
import Products from './views/Products'
import Import from './views/Import'
import Planning from './views/Planning'
import Toast from './Toast'
import Auth from './Auth'

export type View = 'dashboard' | 'products' | 'import' | 'planning'

export default function AppShell() {
  const { user, loadingAuth, loadingData } = useApp()
  const [view, setView] = useState<View>('dashboard')

  // Checking session
  if (loadingAuth) {
    return (
      <div className={styles.fullscreenLoader}>
        <div className={styles.loaderLogo}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
          ExpoPro
        </div>
        <div className={styles.loaderSpinner} />
      </div>
    )
  }

  // Not logged in
  if (!user) return <Auth />

  const navigate = (v: View) => setView(v)

  return (
    <>
      <div className={styles.app}>
        <Topbar />
        <Sidebar current={view} onNavigate={navigate} />
        <main className={styles.main}>
          {loadingData ? (
            <div className={styles.dataLoader}>
              <div className={styles.loaderSpinner} />
              <span>Loading your data…</span>
            </div>
          ) : (
            <>
              {view === 'dashboard' && <Dashboard onNavigate={navigate} />}
              {view === 'products'  && <Products />}
              {view === 'import'    && <Import onNavigate={navigate} />}
              {view === 'planning'  && <Planning onNavigate={navigate} />}
            </>
          )}
        </main>
      </div>

      <nav className={styles.bottomNav}>
        {NAV_ITEMS.map(item => (
          <button
            key={item.view}
            className={`${styles.bottomNavItem} ${view === item.view ? styles.active : ''}`}
            onClick={() => navigate(item.view)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <Toast />
    </>
  )
}

const NAV_ITEMS: { view: View; label: string; icon: React.ReactNode }[] = [
  {
    view: 'dashboard',
    label: 'Dashboard',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
  },
  {
    view: 'products',
    label: 'Products',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 3H8a2 2 0 0 0-2 2v2h12V5a2 2 0 0 0-2-2z"/></svg>
  },
  {
    view: 'import',
    label: 'Import',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
  },
  {
    view: 'planning',
    label: 'Planning',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="13" y2="14"/><line x1="8" y1="17" x2="11" y2="17"/></svg>
  },
]
