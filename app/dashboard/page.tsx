import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import DashboardClient from './DashboardClient'

async function getDashboardData() {
  const today = new Date().toISOString().split('T')[0]
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  const [
    { data: todayInvoices },
    { data: monthInvoices },
    { data: products },
    { data: lowStock },
    { data: recentInvoices },
  ] = await Promise.all([
    supabaseAdmin.from('invoices').select('total_amount').gte('created_at', `${today}T00:00:00`).eq('payment_status', 'paid'),
    supabaseAdmin.from('invoices').select('total_amount, created_at').gte('created_at', monthStart).eq('payment_status', 'paid'),
    supabaseAdmin.from('products').select('id').eq('is_active', true),
    supabaseAdmin.from('products').select('id, name, quantity, low_stock_threshold').eq('is_active', true).filter('quantity', 'lte', 10).order('quantity').limit(5),
    supabaseAdmin.from('invoices').select('invoice_number, customer_name, total_amount, created_at, payment_method').order('created_at', { ascending: false }).limit(8),
  ])

  const todayRevenue = todayInvoices?.reduce((s, i) => s + i.total_amount, 0) ?? 0
  const monthRevenue = monthInvoices?.reduce((s, i) => s + i.total_amount, 0) ?? 0
  const todayOrders = todayInvoices?.length ?? 0
  const totalProducts = products?.length ?? 0

  // Build daily chart data for current month
  const chartData: Record<string, number> = {}
  monthInvoices?.forEach(inv => {
    const day = inv.created_at.split('T')[0]
    chartData[day] = (chartData[day] ?? 0) + inv.total_amount
  })
  const salesChart = Object.entries(chartData).map(([date, revenue]) => ({
    date: new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    revenue,
  })).slice(-14)

  return { todayRevenue, monthRevenue, todayOrders, totalProducts, lowStock: lowStock ?? [], recentInvoices: recentInvoices ?? [], salesChart }
}

export default async function DashboardPage() {
  const session = await getSession()
  const data = await getDashboardData()
  return <DashboardClient data={data} userName={session?.name ?? ''} />
}
