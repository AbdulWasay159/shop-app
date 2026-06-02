'use client'

export interface InvoiceData {
  invoice_number: string
  created_at: string
  customer_name: string
  payment_method: string
  subtotal: number
  discount_percentage: number
  discount_amount: number
  total_amount: number
  items: {
    product_name: string
    quantity: number
    unit_price: number
    line_total: number
  }[]
}

export async function generateInvoicePDF(invoice: InvoiceData) {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || 'My Retail Shop'
  const shopAddress = process.env.NEXT_PUBLIC_SHOP_ADDRESS || ''
  const shopPhone = process.env.NEXT_PUBLIC_SHOP_PHONE || ''
  const shopGSTIN = process.env.NEXT_PUBLIC_SHOP_GSTIN || ''
  const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '₹'
  const pageW = doc.internal.pageSize.getWidth()

  // Header background
  doc.setFillColor(52, 63, 235)
  doc.rect(0, 0, pageW, 40, 'F')

  // Shop name
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(22)
  doc.setFont('helvetica', 'bold')
  doc.text(shopName, 14, 16)

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  if (shopAddress) doc.text(shopAddress, 14, 23)
  if (shopPhone) doc.text(`Phone: ${shopPhone}`, 14, 29)
  if (shopGSTIN) doc.text(`GSTIN: ${shopGSTIN}`, 14, 35)

  // Invoice title on right
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('INVOICE', pageW - 14, 16, { align: 'right' })
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(`#${invoice.invoice_number}`, pageW - 14, 24, { align: 'right' })
  doc.text(new Date(invoice.created_at).toLocaleDateString('en-IN'), pageW - 14, 30, { align: 'right' })

  // Bill To section
  doc.setTextColor(30, 30, 30)
  doc.setFillColor(245, 247, 255)
  doc.rect(14, 48, 90, 20, 'F')
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(100, 100, 100)
  doc.text('BILL TO', 18, 55)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(invoice.customer_name, 18, 63)

  // Payment method
  doc.setFillColor(245, 247, 255)
  doc.rect(pageW - 74, 48, 60, 20, 'F')
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(100, 100, 100)
  doc.text('PAYMENT METHOD', pageW - 70, 55)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(invoice.payment_method.toUpperCase(), pageW - 70, 63)

  // Items table
  autoTable(doc, {
    startY: 76,
    head: [['#', 'Product', 'Qty', `Rate (${currency})`, `Amount (${currency})`]],
    body: invoice.items.map((item, i) => [
      i + 1,
      item.product_name,
      item.quantity,
      item.unit_price.toFixed(2),
      item.line_total.toFixed(2),
    ]),
    headStyles: {
      fillColor: [52, 63, 235],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: { fontSize: 9, textColor: [30, 30, 30] },
    alternateRowStyles: { fillColor: [248, 249, 255] },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 80 },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 30, halign: 'right' },
      4: { cellWidth: 30, halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  })

  const finalY = (doc as any).lastAutoTable.finalY + 8

  // Totals box
  const totalsX = pageW - 80
  let totalsY = finalY

  const addTotalRow = (label: string, value: string, bold = false, color?: [number,number,number]) => {
    if (bold) {
      doc.setFillColor(52, 63, 235)
      doc.rect(totalsX - 6, totalsY - 5, 72, 10, 'F')
      doc.setTextColor(255, 255, 255)
    } else {
      doc.setTextColor(color ? color[0] : 60, color ? color[1] : 60, color ? color[2] : 60)
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(bold ? 11 : 9)
    doc.text(label, totalsX, totalsY)
    doc.text(value, pageW - 14, totalsY, { align: 'right' })
    totalsY += 10
  }

  addTotalRow('Subtotal:', `${currency}${invoice.subtotal.toFixed(2)}`)
  if (invoice.discount_amount > 0) {
    addTotalRow(`Discount (${invoice.discount_percentage}%):`, `-${currency}${invoice.discount_amount.toFixed(2)}`, false, [22, 163, 74])
  }
  addTotalRow('TOTAL:', `${currency}${invoice.total_amount.toFixed(2)}`, true)

  // Footer
  doc.setTextColor(150, 150, 150)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.text('Thank you for your business!', pageW / 2, 285, { align: 'center' })
  doc.text('This is a computer-generated invoice.', pageW / 2, 290, { align: 'center' })

  doc.save(`Invoice-${invoice.invoice_number}.pdf`)
}
