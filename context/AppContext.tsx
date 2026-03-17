'use client'
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { Product, GoalSettings, Expo, ProcessedData } from '@/lib/types'
import * as storage from '@/lib/storage'
import { genId } from '@/lib/utils'

export type ToastType = 'success' | 'error' | 'milestone'
interface ToastState { msg: string; type: ToastType; id: number }

interface AppContextValue {
  // Expos
  expos: Expo[]
  activeExpo: Expo | null
  setActiveExpoId: (id: string | null) => void
  saveExpo: (id: string, name: string, data: ProcessedData, mode: 'new' | 'overwrite' | 'merge') => void
  deleteExpo: (id: string) => void
  renameExpo: (id: string, name: string) => void

  // Products
  products: Product[]
  addProduct: (data: Omit<Product, 'id'>) => void
  updateProduct: (id: string, data: Omit<Product, 'id'>) => void
  deleteProduct: (id: string) => void

  // Toast
  toast: ToastState | null
  showToast: (msg: string, type?: ToastType) => void

  // Goal
  goal: GoalSettings
  setGoal: (g: GoalSettings) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [products, setProducts]         = useState<Product[]>([])
  const [expos, setExpos]               = useState<Expo[]>([])
  const [activeExpoId, setActiveExpoIdState] = useState<string | null>(null)
  const [toast, setToast]               = useState<ToastState | null>(null)
  const [toastTimer, setToastTimer]     = useState<ReturnType<typeof setTimeout> | null>(null)
  const [goal, setGoalState]            = useState<GoalSettings>({ target: 1000, enabled: false })

  useEffect(() => {
    storage.seedIfEmpty()
    setProducts(storage.getProducts())
    const stored = storage.getExpos()
    setExpos(stored)
    const storedActive = storage.getActiveExpoId()
    // Auto-select most recent expo if saved id is gone
    if (storedActive && stored.find(e => e.id === storedActive)) {
      setActiveExpoIdState(storedActive)
    } else if (stored.length > 0) {
      const latest = [...stored].sort((a, b) => b.importedAt - a.importedAt)[0]
      storage.setActiveExpoId(latest.id)
      setActiveExpoIdState(latest.id)
    }
    setGoalState(storage.getGoal())
  }, [])

  const activeExpo = expos.find(e => e.id === activeExpoId) ?? null

  const showToast = useCallback((msg: string, type: ToastType = 'success') => {
    setToast({ msg, type, id: Date.now() })
    if (toastTimer) clearTimeout(toastTimer)
    const duration = type === 'milestone' ? 4500 : 3000
    const t = setTimeout(() => setToast(null), duration)
    setToastTimer(t)
  }, [toastTimer])

  const setActiveExpoId = useCallback((id: string | null) => {
    storage.setActiveExpoId(id)
    setActiveExpoIdState(id)
  }, [])

  const saveExpo = useCallback((id: string, name: string, data: ProcessedData, mode: 'new' | 'overwrite' | 'merge') => {
    if (mode === 'new') {
      const expo: Expo = { id: id || genId(), name, importedAt: Date.now(), data }
      storage.upsertExpo(expo)
      const updated = storage.getExpos()
      setExpos(updated)
      storage.setActiveExpoId(expo.id)
      setActiveExpoIdState(expo.id)
    } else if (mode === 'overwrite') {
      const existing = storage.getExpos().find(e => e.id === id)
      if (!existing) return
      const expo: Expo = { ...existing, name, importedAt: Date.now(), data }
      storage.upsertExpo(expo)
      setExpos(storage.getExpos())
      storage.setActiveExpoId(id)
      setActiveExpoIdState(id)
    } else if (mode === 'merge') {
      const existing = storage.getExpos().find(e => e.id === id)
      if (!existing) return
      const merged = storage.mergeExpoData(existing.data, data)
      const expo: Expo = { ...existing, name, importedAt: Date.now(), data: merged }
      storage.upsertExpo(expo)
      setExpos(storage.getExpos())
      storage.setActiveExpoId(id)
      setActiveExpoIdState(id)
    }
  }, [])

  const deleteExpo = useCallback((id: string) => {
    storage.deleteExpoById(id)
    const remaining = storage.getExpos()
    setExpos(remaining)
    if (activeExpoId === id) {
      const newActive = remaining.length > 0
        ? [...remaining].sort((a, b) => b.importedAt - a.importedAt)[0].id
        : null
      storage.setActiveExpoId(newActive)
      setActiveExpoIdState(newActive)
    }
  }, [activeExpoId])

  const renameExpo = useCallback((id: string, name: string) => {
    const list = storage.getExpos()
    const idx = list.findIndex(e => e.id === id)
    if (idx < 0) return
    list[idx] = { ...list[idx], name }
    storage.saveExpos(list)
    setExpos(storage.getExpos())
  }, [])

  const setGoal = useCallback((g: GoalSettings) => {
    storage.saveGoal(g)
    setGoalState(g)
  }, [])

  const addProduct = useCallback((data: Omit<Product, 'id'>) => {
    storage.addProduct(data)
    setProducts(storage.getProducts())
  }, [])
  const updateProduct = useCallback((id: string, data: Omit<Product, 'id'>) => {
    storage.updateProduct(id, data)
    setProducts(storage.getProducts())
  }, [])
  const deleteProduct = useCallback((id: string) => {
    storage.deleteProduct(id)
    setProducts(storage.getProducts())
  }, [])

  return (
    <AppContext.Provider value={{
      expos, activeExpo, setActiveExpoId, saveExpo, deleteExpo, renameExpo,
      products, addProduct, updateProduct, deleteProduct,
      toast, showToast,
      goal, setGoal,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
