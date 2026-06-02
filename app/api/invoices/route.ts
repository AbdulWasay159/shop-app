import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { z } from 'zod'

const InvoiceSchema = z.object({
  customer_name: z.string().min(1).max(255),
  discount_percentage: z.number().min(0).max(100).default(0),
  payment_method: z.enum(['cash', 'card', 'upi', 'credit']).default('cash'),
  notes: z.string().optional(),
  items: z.array(z.object({
    product_id: z.string().uuid(),
    quantity: z.number().int().positive(),
    unit_price: z.number().positive(),
  })).min(1),
})

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const page = parseInt(searchParams.get('page') ?? '1')
  const limit = 20
  const offset = (page - 1) * limit
  const search = searchParams.get('search') ?? ''

  let query = supabaseAdmin
    .from('invoices')
    .select('*, invoice_items(*, products(name))', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (search) query = query.ilike('invoice_number', `%${search}%`)

  const { data, error, count } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ invoices: data, total: count, page, limit })
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json()
    const { items, customer_name, discount_percentage, payment_method, notes } = InvoiceSchema.parse(body)

    // Fetch products
    const productIds = items.map(i => i.product_id)
    const { data: products, error: prodErr } = await supabaseAdmin
      .from('products')
      .select('id, name, quantity, purchase_price, selling_price')
      .in('id', productIds)
      .eq('is_active', true)

    if (prodErr || !products || products.length !== productIds.length) {
      return NextResponse.json({ error: 'One or more products not found' }, { status: 400 })
    }

    // Check stock
    for (const item of items) {
      const p = products.find(p => p.id === item.product_id)!
      if (p.quantity < item.quantity) {
        return NextResponse.json({ error: `Insufficient stock for "${p.name}". Available: ${p.quantity}` }, { status: 400 })
      }
    }

    // Calculate totals
    let subtotal = 0
    const invoiceItems = items.map(item => {
      const p = products.find(p => p.id === item.product_id)!
      const line_total = item.unit_price * item.quantity
      const profit = (item.unit_price - p.purchase_price) * item.quantity
      subtotal += line_total
      return { product_id: item.product_id, product_name: p.name, quantity: item.quantity, unit_price: item.unit_price, purchase_price: p.purchase_price, discount_amount: 0, line_total, profit }
    })

    const discount_amount = subtotal * (discount_percentage / 100)
    const total_amount = subtotal - discount_amount

    // Create invoice
    const { data: invoice, error: invErr } = await supabaseAdmin
      .from('invoices')
      .insert({ customer_name, subtotal, discount_amount, discount_percentage, total_amount, payment_method, notes, created_by: session.userId })
      .select()
      .single()

    if (invErr) return NextResponse.json({ error: invErr.message }, { status: 500 })

    // Insert items
    await supabaseAdmin.from('invoice_items').insert(invoiceItems.map(i => ({ ...i, invoice_id: invoice.id })))

    // Deduct stock
    for (const item of items) {
      const p = products.find(p => p.id === item.product_id)!
      const newQty = p.quantity - item.quantity
      await supabaseAdmin.from('products').update({ quantity: newQty }).eq('id', item.product_id)
      await supabaseAdmin.from('inventory_history').insert({
        product_id: item.product_id,
        change_type: 'sale',
        quantity_before: p.quantity,
        quantity_change: -item.quantity,
        quantity_after: newQty,
        notes: `Invoice ${invoice.invoice_number}`,
        created_by: session.userId,
      })
    }

    return NextResponse.json({ invoice }, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) return NextResponse.json({ error: 'Validation failed', details: err.errors }, { status: 400 })
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
