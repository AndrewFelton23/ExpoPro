'use client'
import { useEffect, useRef, useState } from 'react'

interface Props {
  value: number
  format?: (n: number) => string
  duration?: number
  className?: string
}

export default function AnimatedCounter({ value, format = String, duration = 700, className }: Props) {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)
  const frameRef = useRef<number>()

  useEffect(() => {
    const from = fromRef.current
    if (from === value) return

    const start = performance.now()

    function animate(now: number) {
      const p = Math.min((now - start) / duration, 1)
      // ease out cubic
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplay(from + (value - from) * eased)
      if (p < 1) {
        frameRef.current = requestAnimationFrame(animate)
      } else {
        fromRef.current = value
        setDisplay(value)
      }
    }

    frameRef.current = requestAnimationFrame(animate)
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [value, duration])

  return <span className={className}>{format(display)}</span>
}
