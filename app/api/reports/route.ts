import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') ?? 'daily'
  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]

  let startDate: string, endDate: string

  if (type === 'daily') {
    startDate = date; endDate = date
  } else if (type === 'weekly') {
    const d = new Date(date)
    const start = new Date(d); start.setDate(d.getDate() - d.getDay())
    const end = new Date(start); end.setDate(start.getDate() + 6)
    startDate = start.toISOString().split('T')[0]
    endDate = end.toISOString().split('T')[0]
  } else {
    const [y, m] = date.split('-')
    startDate = `${y}-${m}-01`
    endDate = `${y}-${m}-${new Date(parseInt(y), parseInt(m), 0).getDate()}`
  }

  const [{ data: invoices }, { data: items }, { data: lowStock }, { data: topProducts }] = await Promise.all([
    supabaseAdmin.from('invoices').select('*').gte('created_at', `${startDate}T00:00:00`).lte('created_at', `${endDate}T23:59:59`).eq('payment_status', 'paid'),
    supabaseAdmin.from('invoice_items').select('profit, quantity, product_name, invoices!inner(created_at, payment_status)').gte('invoices.created_at', `${startDate}T00:00:00`).lte('invoices.created_at', `${endDate}T23:59:59`),
    supabaseAdmin.from('products').select('name, quantity, low_stock_threshold').eq('is_active', true).filter('quantity', 'lte', 10).order('quantity').limit(10),
    supabaseAdmin.from('invoice_items').select('product_name, quantity, line_total').gte('created_at', `${startDate}T00:00:00`).lte('created_at', `${endDate}T23:59:59`).limit(100),
  ])

  const totalRevenue = invoices?.reduce((s, i) => s + i.total_amount, 0) ?? 0
  const totalProfit = items?.reduce((s, i) => s + (i.profit ?? 0), 0) ?? 0
  const totalOrders = invoices?.length ?? 0
  const avgOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0

  // Top products by revenue
  const prodMap: Record<string, { qty: number; revenue: number }> = {}
  topProducts?.forEach(item => {
    if (!prodMap[item.product_name]) prodMap[item.product_name] = { qty: 0, revenue: 0 }
    prodMap[item.product_name].qty += item.quantity
    prodMap[item.product_name].revenue += item.line_total
  })
  const topProductsList = Object.entries(prodMap)
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  // Payment method breakdown
  const paymentBreakdown: Record<string, number> = {}
  invoices?.forEach(inv => {
    paymentBreakdown[inv.payment_method] = (paymentBreakdown[inv.payment_method] ?? 0) + inv.total_amount
  })

  return NextResponse.json({
    period: { type, startDate, endDate },
    summary: { totalRevenue, totalProfit, totalOrders, avgOrder, profitMargin: totalRevenue > 0 ? (totalProfit / totalRevenue * 100) : 0 },
    lowStockItems: lowStock ?? [],
    topProducts: topProductsList,
    paymentBreakdown,
  })
}
