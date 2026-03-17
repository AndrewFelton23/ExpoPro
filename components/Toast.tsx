'use client'
import { useApp } from '@/context/AppContext'
import styles from './Toast.module.css'

const ICONS: Record<string, string> = {
  success: '✓',
  error: '✕',
  milestone: '★',
}

export default function Toast() {
  const { toast } = useApp()

  return (
    <div className={`${styles.toast} ${toast ? styles.show : ''} ${toast ? styles[toast.type] : ''}`}>
      <span className={styles.icon}>{toast ? ICONS[toast.type] : ''}</span>
      <span>{toast?.msg}</span>
    </div>
  )
}
