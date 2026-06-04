'use client'

import { useState, useEffect, useCallback } from 'react'

const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '₹'

interface Product {
  id: string; name: string; sku: string; company: string; category: string
  mrp: number; purchase_price: number; profit_percentage: number; selling_price: number
  quantity: number; low_stock_threshold: number; unit: string; description: string
}

function Modal({ open, onClose, title, children }: any) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

function ProductForm({ initial, onSave, onClose }: { initial?: Product; onSave: (data: any) => void; onClose: () => void }) {
  const [form, setForm] = useState({
    name: initial?.name ?? '', sku: initial?.sku ?? '',
    company: initial?.company ?? '', category: initial?.category ?? '',
    mrp: initial?.mrp ?? 0, purchase_price: initial?.purchase_price ?? 0,
    profit_percentage: initial?.profit_percentage ?? 20,
    quantity: initial?.quantity ?? 0, low_stock_threshold: initial?.low_stock_threshold ?? 10,
    unit: initial?.unit ?? 'pcs', description: initial?.description ?? '',
    selling_price: initial?.selling_price ?? 0,
  })
  const [loading, setLoading] = useState(false)
  const sellingPrice = form.purchase_price + (form.purchase_price * form.profit_percentage / 100)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    await onSave({ ...form, selling_price: sellingPrice })
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label">Product Name *</label>
          <input className="input" value={form.name} onChange={e => set('name', e.target.value)} required placeholder="e.g. Single Socket Pipe 10ft" />
        </div>
        <div>
          <label className="label">Company / Brand</label>
          <input className="input" value={form.company} onChange={e => set('company', e.target.value)} placeholder="e.g. Sudhakar, Aashirwaad" />
        </div>
        <div>
          <label className="label">Category</label>
          <input className="input" value={form.category} onChange={e => set('category', e.target.value)} placeholder="e.g. Pipes & Fittings" />
        </div>
        <div>
          <label className="label">SKU / Barcode</label>
          <input className="input" value={form.sku} onChange={e => set('sku', e.target.value)} placeholder="Optional" />
        </div>
        <div>
          <label className="label">Description / Spec</label>
          <input className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder='e.g. 3/4"' />
        </div>
        <div>
          <label className="label">MRP ({currency})</label>
          <input className="input" type="number" step="0.01" min="0" value={form.mrp} onChange={e => set('mrp', parseFloat(e.target.value) || 0)} />
        </div>
        <div>
          <label className="label">Purchase Price ({currency}) *</label>
          <input className="input" type="number" step="0.01" min="0" required value={form.purchase_price} onChange={e => set('purchase_price', parseFloat(e.target.value) || 0)} />
        </div>
        <div>
          <label className="label">Profit %</label>
          <input className="input" type="number" step="0.1" min="0" value={form.profit_percentage} onChange={e => set('profit_percentage', parseFloat(e.target.value) || 0)} />
        </div>
        <div>
          <label className="label">Selling Price ({currency})</label>
          <div className="input bg-slate-700/50 text-brand-400 font-bold font-mono">{sellingPrice.toFixed(2)}</div>
          <p className="text-xs text-slate-500 mt-1">Auto-calculated</p>
        </div>
        <div>
          <label className="label">Quantity</label>
          <input className="input" type="number" min="0" value={form.quantity} onChange={e => set('quantity', parseInt(e.target.value) || 0)} />
        </div>
        <div>
          <label className="label">Unit</label>
          <select className="input" value={form.unit} onChange={e => set('unit', e.target.value)}>
            {['pcs', 'kg', 'g', 'litre', 'ml', 'pack', 'box', 'dozen', 'pair', 'ft', 'mtr'].map(u => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Low Stock Alert</label>
          <input className="input" type="number" min="0" value={form.low_stock_threshold} onChange={e => set('low_stock_threshold', parseInt(e.target.value) || 0)} />
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
        <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
          {loading ? <span className="spinner" /> : initial ? 'Update Product' : 'Add Product'}
        </button>
      </div>
    </form>
  )
}

const COMPANY_COLORS: Record<string, string> = {
  'Sudhakar': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  'Aashirwaad': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'General': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
}

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterCompany, setFilterCompany] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | undefined>()
  const [importing, setImporting] = useState(false)
  const [toast, setToast] = useState('')

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000) }

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/products?search=${encodeURIComponent(search)}`)
    const data = await res.json()
    setProducts(data.products ?? [])
    setLoading(false)
  }, [search])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  const companies = Array.from(
  new Set(products.map(p => p.company).filter(Boolean))
  ).sort()
  const categories = Array.from(
  new Set(products.map(p => p.category).filter(Boolean))
  ).sort()

  const filtered = products.filter(p => {
    if (filterCompany && p.company !== filterCompany) return false
    if (filterCategory && p.category !== filterCategory) return false
    return true
  })

  async function handleSave(form: any) {
    const method = editing ? 'PUT' : 'POST'
    const url = editing ? `/api/products/${editing.id}` : '/api/products'
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    if (res.ok) { setModalOpen(false); setEditing(undefined); fetchProducts(); showToast(editing ? 'Product updated!' : 'Product added!') }
    else { const d = await res.json(); showToast(d.error || 'Error saving') }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"?\nThis cannot be undone.`)) return
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' })
    if (res.ok) { fetchProducts(); showToast('Product deleted') }
  }

  async function handleExport() {
    const res = await fetch('/api/products/export')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `inventory-${new Date().toISOString().split('T')[0]}.xlsx`; a.click()
    URL.revokeObjectURL(url)
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    setImporting(true)
    const form = new FormData(); form.append('file', file)
    const res = await fetch('/api/products/export', { method: 'POST', body: form })
    const data = await res.json()
    setImporting(false); fetchProducts()
    showToast(`Imported ${data.imported} products${data.errors?.length ? `, ${data.errors.length} errors` : ''}`)
    e.target.value = ''
  }

  const lowStockCount = products.filter(p => p.quantity <= p.low_stock_threshold).length

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-brand-600 text-white px-4 py-3 rounded-xl shadow-xl text-sm font-medium animate-slide-up">
          {toast}
        </div>
      )}

      <div className="page-header flex-wrap gap-3">
        <div>
          <h1 className="page-title">Inventory</h1>
          <p className="text-slate-400 text-sm">{filtered.length} of {products.length} products · {lowStockCount} low stock</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <label className="btn-secondary cursor-pointer">
            {importing ? <span className="spinner" /> : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            )}
            Import Excel
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImport} />
          </label>
          <button onClick={handleExport} className="btn-secondary">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Export Excel
          </button>
          <button onClick={() => { setEditing(undefined); setModalOpen(true) }} className="btn-primary">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            Add Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input className="input pl-9" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto" value={filterCompany} onChange={e => setFilterCompany(e.target.value)}>
          <option value="">All Companies</option>
          {companies.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input w-auto" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {(filterCompany || filterCategory) && (
          <button onClick={() => { setFilterCompany(''); setFilterCategory('') }} className="btn-secondary py-2 px-3 text-xs">
            Clear Filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Company</th>
                <th>Category</th>
                <th>Purchase</th>
                <th>Profit%</th>
                <th>Selling</th>
                <th>MRP</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="text-center py-12 text-slate-500">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-12 text-slate-500">No products found</td></tr>
              ) : filtered.map(p => (
                <tr key={p.id}>
                  <td>
                    <div className="font-medium text-slate-200">{p.name}</div>
                    {p.description && <div className="text-xs text-slate-500">{p.description}</div>}
                    {p.sku && <div className="text-xs text-slate-600 font-mono">#{p.sku}</div>}
                  </td>
                  <td>
                    {p.company ? (
                      <span className={`badge border text-xs ${COMPANY_COLORS[p.company] ?? 'bg-slate-700 text-slate-300'}`}>
                        {p.company}
                      </span>
                    ) : '—'}
                  </td>
                  <td>{p.category ? <span className="badge badge-blue">{p.category}</span> : '—'}</td>
                  <td className="font-mono text-sm">{currency}{p.purchase_price?.toFixed(2)}</td>
                  <td className="text-emerald-400 font-mono text-sm">{p.profit_percentage}%</td>
                  <td className="font-bold text-slate-200 font-mono">{currency}{p.selling_price?.toFixed(2)}</td>
                  <td className="font-mono text-sm text-slate-400">{currency}{p.mrp?.toFixed(2)}</td>
                  <td>
                    <span className={`badge ${p.quantity === 0 ? 'badge-red' : p.quantity <= p.low_stock_threshold ? 'badge-yellow' : 'badge-green'}`}>
                      {p.quantity} {p.unit}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => { setEditing(p); setModalOpen(true) }} title="Edit"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-400 hover:bg-brand-500/10 transition-colors">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button onClick={() => handleDelete(p.id, p.name)} title="Delete"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setEditing(undefined) }} title={editing ? 'Edit Product' : 'Add New Product'}>
        <ProductForm initial={editing} onSave={handleSave} onClose={() => { setModalOpen(false); setEditing(undefined) }} />
      </Modal>
    </div>
  )
}
