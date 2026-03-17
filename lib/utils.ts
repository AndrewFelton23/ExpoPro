import { Category } from './types'

export function fmt(n: number): string {
  const num = n || 0
  const [int, dec] = Math.abs(num).toFixed(2).split('.')
  const formatted = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `R${formatted}.${dec}`
}

export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export function genId(): string {
  try { return crypto.randomUUID() }
  catch {
    // UUID v4 fallback
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
    })
  }
}

export const CAT_COLOR: Record<Category, string> = {
  footwear:    '#a78bfa',
  clothing:    '#4f8ef7',
  accessories: '#2dd4bf',
  nutrition:   '#34d399',
  equipment:   '#fbbf24',
  other:       '#fb923c',
}

export const CAT_BG: Record<Category, string> = {
  footwear:    'rgba(167,139,250,0.12)',
  clothing:    'rgba(79,142,247,0.12)',
  accessories: 'rgba(45,212,191,0.12)',
  nutrition:   'rgba(52,211,153,0.12)',
  equipment:   'rgba(251,191,36,0.12)',
  other:       'rgba(251,146,60,0.12)',
}

export const CATEGORIES: Category[] = ['footwear', 'clothing', 'accessories', 'nutrition', 'equipment', 'other']
