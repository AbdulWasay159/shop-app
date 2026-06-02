'use client'

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

interface DashboardData {
  todayRevenue: number
  monthRevenue: number
  todayOrders: number
  totalProducts: number
  lowStock: any[]
  recentInvoices: any[]
  salesChart: { date: string; revenue: number }[]
}

const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '₹'

function fmt(n: number) {
  if (n >= 100000) return `${currency}${(n / 100000).toFixed(1)}L`
  if (n >= 1000) return `${currency}${(n / 1000).toFixed(1)}K`
  return `${currency}${n.toFixed(0)}`
}

export default function DashboardClient({ data, userName }: { data: DashboardData; userName: string }) {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const stats = [
    {
      label: "Today's Revenue",
      value: fmt(data.todayRevenue),
      sub: `${data.todayOrders} orders today`,
      color: 'from-brand-600/20 to-brand-600/5',
      border: 'border-brand-600/30',
      icon: (
        <svg className="w-6 h-6 text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: 'Monthly Revenue',
      value: fmt(data.monthRevenue),
      sub: 'This month',
      color: 'from-emerald-600/20 to-emerald-600/5',
      border: 'border-emerald-600/30',
      icon: (
        <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
    {
      label: 'Total Products',
      value: data.totalProducts.toString(),
      sub: 'Active products',
      color: 'from-violet-600/20 to-violet-600/5',
      border: 'border-violet-600/30',
      icon: (
        <svg className="w-6 h-6 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      label: 'Low Stock Alerts',
      value: data.lowStock.length.toString(),
      sub: data.lowStock.length > 0 ? 'Items need restocking' : 'All stock levels OK',
      color: data.lowStock.length > 0 ? 'from-amber-600/20 to-amber-600/5' : 'from-slate-700/20 to-slate-700/5',
      border: data.lowStock.length > 0 ? 'border-amber-600/30' : 'border-slate-700/30',
      icon: (
        <svg className={`w-6 h-6 ${data.lowStock.length > 0 ? 'text-amber-400' : 'text-slate-500'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-100">{greeting}, {userName} 👋</h1>
        <p className="text-slate-400 text-sm mt-0.5">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map(stat => (
          <div key={stat.label} className={`card bg-gradient-to-br ${stat.color} border ${stat.border} animate-slide-up`}>
            <div className="flex items-start justify-between mb-3">
              <div className="p-2 rounded-lg bg-slate-900/60">{stat.icon}</div>
            </div>
            <p className="text-2xl font-bold text-slate-100">{stat.value}</p>
            <p className="text-xs text-slate-400 mt-1">{stat.label}</p>
            <p className="text-xs text-slate-500 mt-0.5">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Chart + Low Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="xl:col-span-2 card">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">Sales — Last 14 Days</h2>
          {data.salesChart.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={data.salesChart} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5462f5" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#5462f5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d47" />
                <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false}
                  tickFormatter={v => `${currency}${v >= 1000 ? (v/1000).toFixed(0)+'K' : v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#162035', border: '1px solid #243050', borderRadius: '8px', color: '#e8eaf6' }}
                  formatter={(v: number) => [`${currency}${v.toFixed(2)}`, 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#5462f5" strokeWidth={2} fill="url(#revenue)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-500 text-sm">No sales data yet</div>
          )}
        </div>

        {/* Low stock */}
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Low Stock Alerts
          </h2>
          {data.lowStock.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-500">
              <svg className="w-8 h-8 text-emerald-500 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm">All stock levels OK</p>
            </div>
          ) : (
            <div className="space-y-2">
              {data.lowStock.map(item => (
                <div key={item.id} className="flex items-center justify-between p-2.5 bg-amber-500/5 border border-amber-500/20 rounded-lg">
                  <div className="min-w-0 flex-1 mr-2">
                    <p className="text-sm text-slate-200 font-medium truncate">{item.name}</p>
                    <p className="text-xs text-slate-500">Threshold: {item.low_stock_threshold}</p>
                  </div>
                  <span className={`badge flex-shrink-0 ${item.quantity === 0 ? 'badge-red' : 'badge-yellow'}`}>
                    {item.quantity} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Invoices */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-4">Recent Invoices</h2>
        {data.recentInvoices.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-8">No invoices yet</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {data.recentInvoices.map(inv => (
                  <tr key={inv.invoice_number}>
                    <td className="font-mono text-brand-400 text-xs">{inv.invoice_number}</td>
                    <td>{inv.customer_name}</td>
                    <td className="font-semibold text-slate-200">{currency}{inv.total_amount?.toFixed(2)}</td>
                    <td><span className="badge badge-slate capitalize">{inv.payment_method}</span></td>
                    <td className="text-slate-500 text-xs">{new Date(inv.created_at).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
