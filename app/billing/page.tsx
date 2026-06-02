'use client'

import { useState, useEffect, useCallback } from 'react'
import { generateInvoicePDF } from '@/lib/pdf'

const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '₹'

interface Product {
  id: string; name: string; selling_price: number; quantity: number; unit: string
}

interface CartItem {
  product_id: string; product_name: string; quantity: number
  unit_price: number; available: number; unit: string
}

interface Invoice {
  id: string; invoice_number: string; customer_name: string
  total_amount: number; subtotal: number; discount_percentage: number
  discount_amount: number; payment_method: string; created_at: string
  invoice_items: { product_name: string; quantity: number; unit_price: number; line_total: number }[]
}

function Modal({ open, onClose, title, children }: any) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-up">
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

export default function BillingPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [customerName, setCustomerName] = useState('')
  const [discount, setDiscount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<'cash'|'card'|'upi'|'credit'>('cash')
  const [notes, setNotes] = useState('')
  const [search, setSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState('')
  const [toastType, setToastType] = useState<'success'|'error'>('success')
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [activeTab, setActiveTab] = useState<'new'|'history'>('new')

  const showToast = (msg: string, type: 'success'|'error' = 'success') => {
    setToast(msg); setToastType(type); setTimeout(() => setToast(''), 4000)
  }

  useEffect(() => {
    fetch('/api/products?search=')
      .then(r => r.json()).then(d => setProducts(d.products ?? []))
  }, [])

  const fetchInvoices = useCallback(async () => {
    const res = await fetch(`/api/invoices?page=${page}&search=${encodeURIComponent(search)}`)
    const data = await res.json()
    setInvoices(data.invoices ?? [])
    setTotal(data.total ?? 0)
  }, [page, search])

  useEffect(() => { fetchInvoices() }, [fetchInvoices])

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(productSearch.toLowerCase()) && p.quantity > 0
  )

  function addToCart(product: Product) {
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.id)
      if (existing) {
        if (existing.quantity >= product.quantity) {
          showToast(`Only ${product.quantity} ${product.unit} available`, 'error'); return prev
        }
        return prev.map(i => i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i)
      }
      return [...prev, { product_id: product.id, product_name: product.name, quantity: 1, unit_price: product.selling_price, available: product.quantity, unit: product.unit }]
    })
    setProductSearch('')
  }

  function updateQty(id: string, qty: number) {
    if (qty <= 0) { removeFromCart(id); return }
    setCart(prev => prev.map(i => {
      if (i.product_id !== id) return i
      if (qty > i.available) { showToast(`Only ${i.available} available`, 'error'); return i }
      return { ...i, quantity: qty }
    }))
  }

  function updatePrice(id: string, price: number) {
    setCart(prev => prev.map(i => i.product_id === id ? { ...i, unit_price: price } : i))
  }

  function removeFromCart(id: string) {
    setCart(prev => prev.filter(i => i.product_id !== id))
  }

  const subtotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0)
  const discountAmount = subtotal * (discount / 100)
  const total_amount = subtotal - discountAmount

  async function handleSubmit() {
    if (!customerName.trim()) { showToast('Enter customer name', 'error'); return }
    if (cart.length === 0) { showToast('Add at least one product', 'error'); return }
    setSubmitting(true)
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          discount_percentage: discount,
          payment_method: paymentMethod,
          notes,
          items: cart.map(i => ({ product_id: i.product_id, quantity: i.quantity, unit_price: i.unit_price }))
        })
      })
      const data = await res.json()
      if (!res.ok) { showToast(data.error || 'Failed to create invoice', 'error'); return }
      showToast(`Invoice ${data.invoice.invoice_number} created!`)
      setCart([]); setCustomerName(''); setDiscount(0); setNotes(''); setPaymentMethod('cash')
      fetchInvoices()
      setActiveTab('history')
    } catch { showToast('Connection error', 'error') }
    finally { setSubmitting(false) }
  }

  async function handlePrint(inv: Invoice) {
    await generateInvoicePDF({
      invoice_number: inv.invoice_number,
      created_at: inv.created_at,
      customer_name: inv.customer_name,
      payment_method: inv.payment_method,
      subtotal: inv.subtotal,
      discount_percentage: inv.discount_percentage,
      discount_amount: inv.discount_amount,
      total_amount: inv.total_amount,
      items: inv.invoice_items,
    })
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-medium animate-slide-up ${toastType === 'success' ? 'bg-brand-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Billing</h1>
          <p className="text-slate-400 text-sm">Create invoices and manage sales</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit">
        {(['new', 'history'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
            {tab === 'new' ? '+ New Invoice' : 'Invoice History'}
          </button>
        ))}
      </div>

      {activeTab === 'new' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left: Product search + cart */}
          <div className="xl:col-span-2 space-y-4">
            {/* Customer & payment */}
            <div className="card grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Customer Name *</label>
                <input className="input" placeholder="Walk-in Customer" value={customerName} onChange={e => setCustomerName(e.target.value)} />
              </div>
              <div>
                <label className="label">Payment Method</label>
                <select className="input" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as any)}>
                  {['cash','card','upi','credit'].map(m => <option key={m} value={m}>{m.toUpperCase()}</option>)}
                </select>
              </div>
            </div>

            {/* Product search */}
            <div className="card">
              <label className="label">Search & Add Products</label>
              <div className="relative mb-3">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input className="input pl-9" placeholder="Type product name..." value={productSearch} onChange={e => setProductSearch(e.target.value)} />
              </div>
              {productSearch && (
                <div className="border border-slate-700 rounded-xl overflow-hidden max-h-52 overflow-y-auto">
                  {filteredProducts.length === 0 ? (
                    <p className="text-slate-500 text-sm p-4 text-center">No products found</p>
                  ) : filteredProducts.slice(0, 8).map(p => (
                    <button key={p.id} onClick={() => addToCart(p)}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800 transition-colors border-b border-slate-800/50 last:border-0">
                      <div className="text-left">
                        <p className="text-sm font-medium text-slate-200">{p.name}</p>
                        <p className="text-xs text-slate-500">{p.quantity} {p.unit} available</p>
                      </div>
                      <span className="text-brand-400 font-bold font-mono text-sm">{currency}{p.selling_price?.toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cart */}
            <div className="card p-0 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-300">Cart ({cart.length} items)</h3>
                {cart.length > 0 && (
                  <button onClick={() => setCart([])} className="text-xs text-red-400 hover:text-red-300">Clear all</button>
                )}
              </div>
              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">No items added yet</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Product</th><th>Qty</th><th>Price ({currency})</th><th>Total</th><th></th></tr></thead>
                    <tbody>
                      {cart.map(item => (
                        <tr key={item.product_id}>
                          <td>
                            <p className="font-medium text-slate-200 text-sm">{item.product_name}</p>
                            <p className="text-xs text-slate-500">Max: {item.available} {item.unit}</p>
                          </td>
                          <td>
                            <input type="number" min="1" max={item.available} value={item.quantity}
                              onChange={e => updateQty(item.product_id, parseInt(e.target.value) || 1)}
                              className="input w-20 text-center py-1.5 text-sm" />
                          </td>
                          <td>
                            <input type="number" min="0" step="0.01" value={item.unit_price}
                              onChange={e => updatePrice(item.product_id, parseFloat(e.target.value) || 0)}
                              className="input w-28 py-1.5 text-sm font-mono" />
                          </td>
                          <td className="font-bold font-mono text-slate-200">
                            {currency}{(item.unit_price * item.quantity).toFixed(2)}
                          </td>
                          <td>
                            <button onClick={() => removeFromCart(item.product_id)} className="text-slate-500 hover:text-red-400 p-1 transition-colors">
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right: Summary */}
          <div className="space-y-4">
            <div className="card space-y-4">
              <h3 className="text-sm font-semibold text-slate-300 border-b border-slate-800 pb-3">Order Summary</h3>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Subtotal</span>
                  <span className="font-mono text-slate-200">{currency}{subtotal.toFixed(2)}</span>
                </div>
                <div>
                  <label className="label">Discount %</label>
                  <input type="number" min="0" max="100" step="0.1" value={discount}
                    onChange={e => setDiscount(parseFloat(e.target.value) || 0)}
                    className="input text-sm" />
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Discount</span>
                    <span className="font-mono text-emerald-400">-{currency}{discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-3 border-t border-slate-800">
                  <span className="font-bold text-slate-100">Total</span>
                  <span className="font-bold text-2xl font-mono text-brand-400">{currency}{total_amount.toFixed(2)}</span>
                </div>
              </div>
              <div>
                <label className="label">Notes (optional)</label>
                <textarea className="input resize-none text-sm" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any special note..." />
              </div>
              <button onClick={handleSubmit} disabled={submitting || cart.length === 0 || !customerName.trim()}
                className="btn-success w-full justify-center py-3 text-base">
                {submitting ? <span className="spinner" /> : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    Create Invoice
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input className="input pl-9" placeholder="Search invoice number..." value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
          </div>

          <div className="card p-0 overflow-hidden">
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Invoice #</th><th>Customer</th><th>Items</th><th>Amount</th><th>Payment</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  {invoices.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-12 text-slate-500">No invoices found</td></tr>
                  ) : invoices.map(inv => (
                    <tr key={inv.id}>
                      <td className="font-mono text-brand-400 text-xs">{inv.invoice_number}</td>
                      <td className="font-medium text-slate-200">{inv.customer_name}</td>
                      <td className="text-slate-400 text-sm">{inv.invoice_items?.length ?? 0} items</td>
                      <td className="font-bold font-mono text-slate-200">{currency}{inv.total_amount?.toFixed(2)}</td>
                      <td><span className="badge badge-slate capitalize">{inv.payment_method}</span></td>
                      <td className="text-slate-500 text-xs">{new Date(inv.created_at).toLocaleDateString('en-IN')}</td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={() => setViewInvoice(inv)} className="p-1.5 rounded-lg text-slate-400 hover:text-brand-400 hover:bg-brand-500/10 transition-colors" title="View">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                          </button>
                          <button onClick={() => handlePrint(inv)} className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors" title="Download PDF">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-slate-400">
            <span>Showing {invoices.length} of {total} invoices</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary py-1.5 px-3 disabled:opacity-40">Previous</button>
              <span className="px-3 py-1.5 bg-slate-800 rounded-lg border border-slate-700">Page {page}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={invoices.length < 20} className="btn-secondary py-1.5 px-3 disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}

      {/* View Invoice Modal */}
      <Modal open={!!viewInvoice} onClose={() => setViewInvoice(null)} title={`Invoice ${viewInvoice?.invoice_number}`}>
        {viewInvoice && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-slate-500 text-xs mb-1">Customer</p><p className="font-semibold text-slate-200">{viewInvoice.customer_name}</p></div>
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-slate-500 text-xs mb-1">Date</p><p className="font-semibold text-slate-200">{new Date(viewInvoice.created_at).toLocaleDateString('en-IN')}</p></div>
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-slate-500 text-xs mb-1">Payment</p><p className="font-semibold text-slate-200 capitalize">{viewInvoice.payment_method}</p></div>
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-slate-500 text-xs mb-1">Total</p><p className="font-bold text-brand-400 font-mono">{currency}{viewInvoice.total_amount?.toFixed(2)}</p></div>
            </div>
            <div className="table-wrap border border-slate-800 rounded-xl overflow-hidden">
              <table className="table">
                <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
                <tbody>
                  {viewInvoice.invoice_items?.map((item, i) => (
                    <tr key={i}>
                      <td className="text-slate-200">{item.product_name}</td>
                      <td>{item.quantity}</td>
                      <td className="font-mono text-sm">{currency}{item.unit_price?.toFixed(2)}</td>
                      <td className="font-mono font-semibold text-slate-200">{currency}{item.line_total?.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-400"><span>Subtotal</span><span className="font-mono">{currency}{viewInvoice.subtotal?.toFixed(2)}</span></div>
              {viewInvoice.discount_amount > 0 && <div className="flex justify-between text-emerald-400"><span>Discount ({viewInvoice.discount_percentage}%)</span><span className="font-mono">-{currency}{viewInvoice.discount_amount?.toFixed(2)}</span></div>}
              <div className="flex justify-between font-bold text-slate-100 text-base pt-2 border-t border-slate-800"><span>Total</span><span className="font-mono text-brand-400">{currency}{viewInvoice.total_amount?.toFixed(2)}</span></div>
            </div>
            <button onClick={() => handlePrint(viewInvoice)} className="btn-primary w-full justify-center">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Download PDF Invoice
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
