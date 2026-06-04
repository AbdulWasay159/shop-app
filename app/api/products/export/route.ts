import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const XLSX = await import('xlsx')
  const { data: products } = await supabaseAdmin
    .from('products')
    .select('name, sku, company, category, mrp, purchase_price, profit_percentage, selling_price, quantity, unit, low_stock_threshold, description')
    .eq('is_active', true)
    .order('name')

  const rows = (products ?? []).map(p => ({
    'Product Name': p.name,
    'SKU': p.sku || '',
    'Company': p.company || '',
    'Category': p.category || '',
    'MRP': p.mrp,
    'Purchase Price': p.purchase_price,
    'Profit %': p.profit_percentage,
    'Selling Price': p.selling_price,
    'Quantity': p.quantity,
    'Unit': p.unit,
    'Low Stock Threshold': p.low_stock_threshold,
    'Description': p.description || '',
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  ws['!cols'] = [30,12,15,18,10,14,10,14,10,8,18,25].map(w => ({ wch: w }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Products')
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="inventory-${new Date().toISOString().split('T')[0]}.xlsx"`,
    },
  })
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'admin') return NextResponse.json({ error: 'Admin only' }, { status: 403 })

  const XLSX = await import('xlsx')
  const formData = await req.formData()
  const file = formData.get('file') as File
  if (!file) return NextResponse.json({ error: 'No file' }, { status: 400 })

  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })

  // Pick "ALL PRODUCTS" sheet if present, else first sheet
  const targetSheet =
    wb.SheetNames.find(n => n.toUpperCase().includes('ALL PRODUCTS')) ??
    wb.SheetNames[0]
  const ws = wb.Sheets[targetSheet]
  const rows = XLSX.utils.sheet_to_json(ws) as any[]

  let imported = 0
  const errors: string[] = []

  // Insert in batches of 50 for speed
  const batch: any[] = []

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const name = String(row['Product Name'] || row.name || '').trim()
    if (!name) {
      errors.push(`Row ${i + 2}: Missing product name`)
      continue
    }

    const sku = String(row.SKU || row.sku || '').trim() || null

    batch.push({
      name,
      sku,
      company:             String(row.Company   || row.company   || '').trim() || null,
      category:            String(row.Category  || row.category  || '').trim() || null,
      mrp:                 parseFloat(row.MRP            ?? row.mrp            ?? 0) || 0,
      purchase_price:      parseFloat(row['Purchase Price'] ?? row.purchase_price ?? 0) || 0,
      profit_percentage:   parseFloat(row['Profit %']     ?? row.profit_percentage ?? 0) || 0,
      quantity:            parseInt  (row.Quantity        ?? row.quantity        ?? 0) || 0,
      unit:                String(row.Unit || row.unit || 'pcs').trim(),
      low_stock_threshold: parseInt  (row['Low Stock Threshold'] ?? row.low_stock_threshold ?? 5) || 5,
      description:         String(row.Description || row.description || '').trim() || null,
      is_active: true,
    })
  }

  // Batch insert in chunks of 50
  for (let i = 0; i < batch.length; i += 50) {
    const chunk = batch.slice(i, i + 50)
    const { error } = await supabaseAdmin.from('products').insert(chunk)
    if (error) {
      errors.push(`Batch ${Math.floor(i / 50) + 1}: ${error.message}`)
    } else {
      imported += chunk.length
    }
  }

  return NextResponse.json({ imported, errors, total: rows.length })
}
