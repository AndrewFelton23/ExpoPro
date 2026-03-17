'use client'
import { useState, useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { fmt, CAT_COLOR, CAT_BG, CATEGORIES } from '@/lib/utils'
import { Category } from '@/lib/types'
import ProductModal from '../ProductModal'
import styles from './Products.module.css'

export default function Products() {
  const { products, activeExpo, deleteProduct, showToast } = useApp()
  const [catFilter, setCatFilter] = useState<Category | ''>('')
  const [search, setSearch]       = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId]       = useState<string | null>(null)

  // Derive stats from active expo's processed products (match by name)
  const stats = useMemo(() => {
    const map: Record<string, { units: number; revenue: number }> = {}
    if (activeExpo) {
      for (const p of activeExpo.data.products) {
        map[p.baseName.toLowerCase()] = { units: p.totalUnits, revenue: p.totalRevenue }
      }
    }
    return map
  }, [activeExpo])

  const filtered = useMemo(() => {
    let list = products
    if (catFilter) list = list.filter(p => p.category === catFilter)
    if (search)    list = list.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
    return list
  }, [products, catFilter, search])

  async function handleDelete(id: string) {
    await deleteProduct(id)
    showToast('Product deleted', 'success')
    setConfirmId(null)
  }

  function openAdd() { setEditId(null); setModalOpen(true) }
  function openEdit(id: string) { setEditId(id); setModalOpen(true) }

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Products</h1>
        <button className={styles.addBtn} onClick={openAdd}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Product
        </button>
      </div>

      <div className={styles.filterRow}>
        <select value={catFilter} onChange={e => setCatFilter(e.target.value as Category | '')} className={styles.select}>
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
        </select>
        <input
          type="text"
          placeholder="Search products…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className={styles.searchInput}
        />
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Category</th>
              <th>Price</th>
              <th>Units Sold</th>
              <th>Revenue</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className={styles.empty}>No products found</td></tr>
            ) : filtered.map(p => {
              const s = stats[p.name.toLowerCase()] || { units: 0, revenue: 0 }
              return (
                <tr key={p.id}>
                  <td className={styles.productName}>{p.name}</td>
                  <td>
                    <span className={styles.catBadge} style={{ background: CAT_BG[p.category], color: CAT_COLOR[p.category] }}>
                      {p.category}
                    </span>
                  </td>
                  <td>{fmt(p.price)}</td>
                  <td>{s.units}</td>
                  <td>{fmt(s.revenue)}</td>
                  <td>
                    {confirmId === p.id ? (
                      <span className={styles.confirmDel}>
                        Delete?
                        <button className={styles.confirmYes} onClick={() => handleDelete(p.id)}>Yes</button>
                        <button className={styles.confirmNo} onClick={() => setConfirmId(null)}>No</button>
                      </span>
                    ) : (
                      <div className={styles.actionBtns}>
                        <button className={`${styles.iconBtn} ${styles.edit}`} title="Edit" onClick={() => openEdit(p.id)}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button className={`${styles.iconBtn} ${styles.del}`} title="Delete" onClick={() => setConfirmId(p.id)}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <ProductModal
          editId={editId}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  )
}
