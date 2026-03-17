'use client'
import { useEffect, useState } from 'react'
import styles from './GoalRing.module.css'

interface Props {
  current: number
  target: number
  size?: number
}

export default function GoalRing({ current, target, size = 130 }: Props) {
  const pct = target > 0 ? Math.min(current / target, 1) : 0
  const [animPct, setAnimPct] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setAnimPct(pct), 80)
    return () => clearTimeout(t)
  }, [pct])

  const strokeW = 10
  const r = (size - strokeW) / 2
  const circ = 2 * Math.PI * r
  const filled = circ * animPct
  const empty = circ - filled
  const color = pct >= 1 ? 'var(--success)' : pct >= 0.75 ? 'var(--warning)' : 'var(--accent)'

  return (
    <div className={styles.wrap} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="var(--bg-elevated)" strokeWidth={strokeW}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${empty}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 0.9s cubic-bezier(0.4,0,0.2,1), stroke 0.4s' }}
        />
      </svg>
      <div className={styles.center}>
        <div className={styles.pct} style={{ color }}>{Math.round(pct * 100)}%</div>
        <div className={styles.label}>of goal</div>
      </div>
    </div>
  )
}
