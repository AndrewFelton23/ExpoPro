'use client'
import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import * as db from '@/lib/db'
import { genId } from '@/lib/utils'
import type { Product, GoalSettings, Expo, ProcessedData, StockItem } from '@/lib/types'
import type { EventType } from '@/lib/eventTypes'

export type ToastType = 'success' | 'error' | 'milestone'
interface ToastState { msg: string; type: ToastType; id: number }

interface AppContextValue {
  // Auth
  user: User | null
  loadingAuth: boolean
  loadingData: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>

  // Expos
  expos: Expo[]
  activeExpo: Expo | null
  setActiveExpoId: (id: string | null) => void
  saveExpo: (id: string, name: string, data: ProcessedData, mode: 'new' | 'overwrite' | 'merge') => Promise<void>
  deleteExpo: (id: string) => Promise<void>
  renameExpo: (id: string, name: string) => Promise<void>

  // Expos (stock)
  addStockToExpo: (expoId: string, stockItems: StockItem[]) => Promise<void>
  setExpoFieldSize: (expoId: string, fieldSize: number | null) => Promise<void>
  setExpoEventType: (expoId: string, eventType: EventType | null) => Promise<void>
  setExpoDate: (expoId: string, date: string | null) => Promise<void>
  saveStockNameMap: (expoId: string, nameMap: Record<string, string>) => Promise<void>

  // Products
  products: Product[]
  addProduct: (data: Omit<Product, 'id'>) => Promise<Product>
  updateProduct: (id: string, data: Omit<Product, 'id'>) => Promise<void>
  deleteProduct: (id: string) => Promise<void>

  // Toast
  toast: ToastState | null
  showToast: (msg: string, type?: ToastType) => void

  // Goal
  goal: GoalSettings
  setGoal: (g: GoalSettings) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser]               = useState<User | null>(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [loadingData, setLoadingData] = useState(false)

  const [expos, setExpos]                       = useState<Expo[]>([])
  const [activeExpoId, setActiveExpoIdState]    = useState<string | null>(null)
  const [products, setProducts]                 = useState<Product[]>([])
  const [goal, setGoalState]                    = useState<GoalSettings>({ target: 1000, enabled: false })
  const [toast, setToast]                       = useState<ToastState | null>(null)
  const [toastTimer, setToastTimer]             = useState<ReturnType<typeof setTimeout> | null>(null)

  // Refs so callbacks always see latest values without re-creating
  const goalRef         = useRef(goal)
  const activeExpoIdRef = useRef(activeExpoId)
  const exposRef        = useRef(expos)
  useEffect(() => { goalRef.current = goal },               [goal])
  useEffect(() => { activeExpoIdRef.current = activeExpoId }, [activeExpoId])
  useEffect(() => { exposRef.current = expos },             [expos])

  const activeExpo = expos.find(e => e.id === activeExpoId) ?? null

  // ─── Load user data ────────────────────────────────────────────────────────

  const loadUserData = useCallback(async () => {
    setLoadingData(true)
    try {
      const [expoList, productList, settings] = await Promise.all([
        db.getExpos(),
        db.getProducts(),
        db.getSettings(),
      ])
      setExpos(expoList)
      setProducts(productList)
      setGoalState(settings.goal)
      goalRef.current = settings.goal

      const activeId = settings.activeExpoId && expoList.find(e => e.id === settings.activeExpoId)
        ? settings.activeExpoId
        : expoList.length > 0 ? expoList[0].id : null
      setActiveExpoIdState(activeId)
      activeExpoIdRef.current = activeId
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoadingData(false)
    }
  }, [])

  // ─── Auth ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoadingAuth(false)
      if (session?.user) loadUserData()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        loadUserData()
      } else {
        setExpos([]); setProducts([]); setActiveExpoIdState(null)
        setGoalState({ target: 1000, enabled: false })
      }
    })
    return () => subscription.unsubscribe()
  }, [loadUserData])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password })
    return { error: error?.message ?? null }
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  // ─── Toast ─────────────────────────────────────────────────────────────────

  const showToast = useCallback((msg: string, type: ToastType = 'success') => {
    setToast({ msg, type, id: Date.now() })
    if (toastTimer) clearTimeout(toastTimer)
    const t = setTimeout(() => setToast(null), type === 'milestone' ? 4500 : 3000)
    setToastTimer(t)
  }, [toastTimer])

  // ─── Expos ─────────────────────────────────────────────────────────────────

  const setActiveExpoId = useCallback((id: string | null) => {
    setActiveExpoIdState(id)
    db.saveSettings(goalRef.current, id).catch(console.error)
  }, [])

  const saveExpo = useCallback(async (id: string, name: string, data: ProcessedData, mode: 'new' | 'overwrite' | 'merge') => {
    let expo: Expo
    if (mode === 'new') {
      expo = { id: id || genId(), name, importedAt: Date.now(), data }
    } else if (mode === 'overwrite') {
      const existing = exposRef.current.find(e => e.id === id)
      expo = { ...(existing ?? { id, importedAt: Date.now() }), name, importedAt: Date.now(), data }
    } else {
      const existing = exposRef.current.find(e => e.id === id)
      if (!existing) return
      expo = { ...existing, name, importedAt: Date.now(), data: db.mergeExpoData(existing.data, data) }
    }

    // Optimistic update
    setExpos(prev => {
      const idx = prev.findIndex(e => e.id === expo.id)
      return idx >= 0 ? prev.map((e, i) => i === idx ? expo : e) : [...prev, expo]
    })
    setActiveExpoIdState(expo.id)

    await db.upsertExpo(expo)
    await db.saveSettings(goalRef.current, expo.id).catch(console.error)
  }, [])

  const deleteExpo = useCallback(async (id: string) => {
    const remaining = exposRef.current.filter(e => e.id !== id)
    setExpos(remaining)
    const newActive = activeExpoIdRef.current === id
      ? (remaining.length > 0 ? remaining[0].id : null)
      : activeExpoIdRef.current
    setActiveExpoIdState(newActive)
    await db.deleteExpoById(id)
    await db.saveSettings(goalRef.current, newActive).catch(console.error)
  }, [])

  const renameExpo = useCallback(async (id: string, name: string) => {
    setExpos(prev => prev.map(e => e.id === id ? { ...e, name } : e))
    const expo = exposRef.current.find(e => e.id === id)
    if (expo) await db.upsertExpo({ ...expo, name })
  }, [])

  const addStockToExpo = useCallback(async (expoId: string, stockItems: StockItem[]) => {
    const expo = exposRef.current.find(e => e.id === expoId)
    if (!expo) return
    const updated: Expo = { ...expo, data: { ...expo.data, stockItems } }
    setExpos(prev => prev.map(e => e.id === expoId ? updated : e))
    await db.upsertExpo(updated)
  }, [])

  const setExpoFieldSize = useCallback(async (expoId: string, fieldSize: number | null) => {
    const expo = exposRef.current.find(e => e.id === expoId)
    if (!expo) return
    const updated: Expo = { ...expo, data: { ...expo.data, fieldSize: fieldSize ?? undefined } }
    setExpos(prev => prev.map(e => e.id === expoId ? updated : e))
    await db.upsertExpo(updated)
  }, [])

  const setExpoEventType = useCallback(async (expoId: string, eventType: EventType | null) => {
    const expo = exposRef.current.find(e => e.id === expoId)
    if (!expo) return
    const updated: Expo = { ...expo, data: { ...expo.data, eventType: eventType ?? undefined } }
    setExpos(prev => prev.map(e => e.id === expoId ? updated : e))
    await db.upsertExpo(updated)
  }, [])

  const saveStockNameMap = useCallback(async (expoId: string, nameMap: Record<string, string>) => {
    const expo = exposRef.current.find(e => e.id === expoId)
    if (!expo) return
    const updated: Expo = { ...expo, data: { ...expo.data, stockNameMap: nameMap } }
    setExpos(prev => prev.map(e => e.id === expoId ? updated : e))
    await db.upsertExpo(updated)
  }, [])

  const setExpoDate = useCallback(async (expoId: string, date: string | null) => {
    const expo = exposRef.current.find(e => e.id === expoId)
    if (!expo) return
    const updated: Expo = { ...expo, data: { ...expo.data, eventDate: date ?? undefined } }
    setExpos(prev => prev.map(e => e.id === expoId ? updated : e))
    await db.upsertExpo(updated)
  }, [])

  // ─── Products ──────────────────────────────────────────────────────────────

  const addProduct = useCallback(async (data: Omit<Product, 'id'>): Promise<Product> => {
    const product: Product = { id: genId(), ...data }
    setProducts(prev => [...prev, product])
    await db.insertProduct(product)
    return product
  }, [])

  const updateProduct = useCallback(async (id: string, data: Omit<Product, 'id'>) => {
    setProducts(prev => prev.map(p => p.id === id ? { ...p, ...data } : p))
    await db.updateProduct(id, data)
  }, [])

  const deleteProduct = useCallback(async (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id))
    await db.deleteProduct(id)
  }, [])

  // ─── Goal ──────────────────────────────────────────────────────────────────

  const setGoal = useCallback(async (g: GoalSettings) => {
    setGoalState(g)
    await db.saveSettings(g, activeExpoIdRef.current).catch(console.error)
  }, [])

  return (
    <AppContext.Provider value={{
      user, loadingAuth, loadingData, signIn, signUp, signOut,
      expos, activeExpo, setActiveExpoId, saveExpo, deleteExpo, renameExpo, addStockToExpo,
      products, addProduct, updateProduct, deleteProduct,
      setExpoFieldSize, setExpoEventType, setExpoDate, saveStockNameMap,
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
