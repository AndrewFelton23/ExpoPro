'use client'
import { useState, useEffect } from 'react'
import { useApp } from '@/context/AppContext'
import { Category } from '@/lib/types'
import { CATEGORIES } from '@/lib/utils'
import styles from './ProductModal.module.css'

interface Props {
  editId?: string | null
  onClose: () => void
}

export default function ProductModal({ editId, onClose }: Props) {
  const { products, addProduct, updateProduct, showToast } = useApp()
  const [name, setName]     = useState('')
  const [price, setPrice]   = useState('')
  const [category, setCategory] = useState<Category>('footwear')

  const isEdit = !!editId

  useEffect(() => {
    if (editId) {
      const p = products.find(x => x.id === editId)
      if (p) { setName(p.name); setPrice(String(p.price)); setCategory(p.category) }
    } else {
      setName(''); setPrice(''); setCategory('footwear')
    }
  }, [editId, products])

  async function handleSave() {
    if (!name.trim()) { showToast('Please enter a product name', 'error'); return }
    const parsedPrice = parseFloat(price)
    if (isNaN(parsedPrice) || parsedPrice < 0) { showToast('Please enter a valid price', 'error'); return }
    if (isEdit && editId) {
      await updateProduct(editId, { name: name.trim(), price: parsedPrice, category })
      showToast('Product updated', 'success')
    } else {
      await addProduct({ name: name.trim(), price: parsedPrice, category })
      showToast('Product added', 'success')
    }
    onClose()
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSave()
    if (e.key === 'Escape') onClose()
  }

  return (
    <div className={styles.overlay} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.modal} onKeyDown={handleKeyDown}>
        <h2 className={styles.title}>{isEdit ? 'Edit Product' : 'Add Product'}</h2>

        <div className={styles.formGroup}>
          <label>Product Name</label>
          <input
            type="text"
            placeholder="e.g. Trail Runner Pro"
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
          />
        </div>
        <div className={styles.formGroup}>
          <label>Price (R)</label>
          <input
            type="number"
            placeholder="0.00"
            min="0"
            step="0.01"
            value={price}
            onChange={e => setPrice(e.target.value)}
          />
        </div>
        <div className={styles.formGroup}>
          <label>Category</label>
          <select value={category} onChange={e => setCategory(e.target.value as Category)}>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
            ))}
          </select>
        </div>

        <div className={styles.actions}>
          <button className={styles.cancelBtn} onClick={onClose}>Cancel</button>
          <button className={styles.saveBtn} onClick={handleSave}>Save Product</button>
        </div>
      </div>
    </div>
  )
}
