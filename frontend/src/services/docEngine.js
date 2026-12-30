import mammoth from 'mammoth'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'

export async function wordToPdf(file) {
  const buf = await file.arrayBuffer()
  const { value: text } = await mammoth.extractRawText({ arrayBuffer: buf })
  if (!text.trim()) throw new Error('No readable text found in this DOCX file.')

  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margin = 40
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2
  const lines = doc.splitTextToSize(text, maxWidth)
  let y = margin
  const lineHeight = 15

  for (const line of lines) {
    if (y > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage()
      y = margin
    }
    doc.text(line, margin, y)
    y += lineHeight
  }

  const blob = doc.output('blob')
  return {
    url: URL.createObjectURL(blob),
    filename: `${file.name.replace(/\.docx?$/i, '')}.pdf`,
    processedSize: blob.size,
    originalSize: file.size,
  }
}

export async function excelToPdf(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const firstSheet = wb.SheetNames[0]
  if (!firstSheet) throw new Error('No sheets found in this workbook.')
  const csv = XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet])

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFontSize(10)
  const margin = 32
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2
  const lines = doc.splitTextToSize(csv, maxWidth)
  let y = margin

  for (const line of lines) {
    if (y > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage()
      y = margin
    }
    doc.text(line, margin, y)
    y += 14
  }

  const blob = doc.output('blob')
  return {
    url: URL.createObjectURL(blob),
    filename: `${file.name.replace(/\.(xlsx|xls|csv)$/i, '')}.pdf`,
    processedSize: blob.size,
    originalSize: file.size,
  }
}
