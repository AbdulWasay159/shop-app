'use client'

import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'

const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '₹'

function fmt(n: number) {
  if (n >= 100000) return `${currency}${(n / 100000).toFixed(1)}L`
  if (n >= 1000) return `${currency}${(n / 1000).toFixed(1)}K`
  return `${currency}${n.toFixed(0)}`
}

const PIE_COLORS = ['#5462f5', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6']

export default function ReportsPage() {
  const [type, setType] = useState<'daily'|'weekly'|'monthly'>('daily')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  async function fetchReport() {
    setLoading(true)
    try {
      const res = await fetch(`/api/reports?type=${type}&date=${date}`)
      const d = await res.json()
      setData(d)
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchReport() }, [type, date])

  const paymentData = data ? Object.entries(data.paymentBreakdown ?? {}).map(([name, value]) => ({ name: name.toUpperCase(), value })) : []

  return (
    <div className="space-y-6">
      <div className="page-header flex-wrap gap-3">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="text-slate-400 text-sm">Sales analytics and insights</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <div className="flex gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
            {(['daily','weekly','monthly'] as const).map(t => (
              <button key={t} onClick={() => setType(t)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${type === t ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                {t}
              </button>
            ))}
          </div>
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="input w-auto text-sm py-2" />
          <button onClick={fetchReport} className="btn-primary py-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            Refresh
          </button>
        </div>
      </div>

      {data && (
        <p className="text-slate-500 text-sm">
          Period: {new Date(data.period.startDate).toLocaleDateString('en-IN')}
          {data.period.startDate !== data.period.endDate && ` — ${new Date(data.period.endDate).toLocaleDateString('en-IN')}`}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="spinner border-brand-500 border-t-transparent w-8 h-8 border-2" />
        </div>
      ) : !data ? null : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
            {[
              { label: 'Revenue', value: fmt(data.summary.totalRevenue), color: 'text-brand-400', bg: 'border-brand-600/30' },
              { label: 'Profit', value: fmt(data.summary.totalProfit), color: 'text-emerald-400', bg: 'border-emerald-600/30' },
              { label: 'Orders', value: data.summary.totalOrders, color: 'text-violet-400', bg: 'border-violet-600/30' },
              { label: 'Avg Order', value: fmt(data.summary.avgOrder), color: 'text-amber-400', bg: 'border-amber-600/30' },
              { label: 'Margin', value: `${data.summary.profitMargin?.toFixed(1)}%`, color: 'text-sky-400', bg: 'border-sky-600/30' },
            ].map(s => (
              <div key={s.label} className={`card border ${s.bg} animate-slide-up`}>
                <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
                <p className="text-xs text-slate-400 mt-1">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Top Products */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-300 mb-4">Top Products by Revenue</h2>
              {data.topProducts.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-slate-500 text-sm">No sales data</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data.topProducts} margin={{ top: 5, right: 5, left: 0, bottom: 5 }} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2d47" horizontal={false} />
                    <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false}
                      tickFormatter={v => `${currency}${v >= 1000 ? (v/1000).toFixed(0)+'K' : v}`} />
                    <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} width={100} />
                    <Tooltip contentStyle={{ backgroundColor: '#162035', border: '1px solid #243050', borderRadius: '8px', color: '#e8eaf6' }}
                      formatter={(v: number) => [`${currency}${v.toFixed(2)}`, 'Revenue']} />
                    <Bar dataKey="revenue" fill="#5462f5" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Payment Breakdown */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-300 mb-4">Payment Method Breakdown</h2>
              {paymentData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-slate-500 text-sm">No payment data</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={paymentData} cx="50%" cy="50%" outerRadius={80} dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      labelLine={{ stroke: '#475569' }}>
                      {paymentData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#162035', border: '1px solid #243050', borderRadius: '8px', color: '#e8eaf6' }}
                      formatter={(v: number) => [`${currency}${v.toFixed(2)}`]} />
                    <Legend formatter={v => <span style={{ color: '#94a3b8', fontSize: 12 }}>{v}</span>} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Low Stock */}
          {data.lowStockItems.length > 0 && (
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                Low Stock Items ({data.lowStockItems.length})
              </h2>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Product</th><th>Current Stock</th><th>Threshold</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.lowStockItems.map((item: any) => (
                      <tr key={item.name}>
                        <td className="font-medium text-slate-200">{item.name}</td>
                        <td className="font-mono font-bold">{item.quantity}</td>
                        <td className="font-mono text-slate-400">{item.low_stock_threshold}</td>
                        <td>
                          <span className={`badge ${item.quantity === 0 ? 'badge-red' : 'badge-yellow'}`}>
                            {item.quantity === 0 ? 'Out of Stock' : 'Low Stock'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
