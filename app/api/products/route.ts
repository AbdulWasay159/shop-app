import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { z } from 'zod'

const ProductSchema = z.object({
  name: z.string().min(1).max(255),
  sku: z.string().max(100).optional().nullable(),
  company: z.string().max(100).optional().nullable(),
  category: z.string().max(100).optional().nullable(),
  mrp: z.number().min(0).default(0),
  purchase_price: z.number().min(0),
  profit_percentage: z.number().min(0).max(10000),
  quantity: z.number().int().min(0).default(0),
  low_stock_threshold: z.number().int().min(0).default(10),
  unit: z.string().max(50).default('pcs'),
  description: z.string().optional().nullable(),
})

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const search = searchParams.get('search') ?? ''
  const category = searchParams.get('category') ?? ''
  const company = searchParams.get('company') ?? ''
  const lowStock = searchParams.get('low_stock') === 'true'

  let query = supabaseAdmin.from('products').select('*').eq('is_active', true).order('name')

  if (search) query = query.ilike('name', `%${search}%`)
  if (category) query = query.eq('category', category)
  if (company) query = query.eq('company', company)
  if (lowStock) query = query.filter('quantity', 'lte', 10)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ products: data })
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'Admin only' }, { status: 403 })

  try {
    const body = await req.json()
    const validated = ProductSchema.parse(body)
    const { data, error } = await supabaseAdmin.from('products').insert(validated).select().single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ product: data }, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) return NextResponse.json({ error: 'Validation failed', details: err.errors }, { status: 400 })
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
