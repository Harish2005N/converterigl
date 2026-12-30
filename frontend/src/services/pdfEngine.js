import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import JSZip from 'jszip'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

const toBlobResult = (bytes, filename, mime = 'application/pdf', originalSize = 0) => {
  const blob = new Blob([bytes], { type: mime })
  return {
    url: URL.createObjectURL(blob),
    filename,
    processedSize: blob.size,
    originalSize,
  }
}

export async function getPdfInfo(file) {
  const buf = await file.arrayBuffer()
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true })
  return { pageCount: doc.getPageCount() }
}

export async function renderPdfThumbnails(file, maxPages = 24) {
  const buf = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise
  const count = Math.min(pdf.numPages, maxPages)
  const thumbs = []
  for (let i = 1; i <= count; i++) {
    const page = await pdf.getPage(i)
    const viewport = page.getViewport({ scale: 0.35 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    thumbs.push({ pageNumber: i, dataUrl: canvas.toDataURL('image/jpeg', 0.7) })
  }
  return { thumbs, totalPages: pdf.numPages }
}

export async function mergePdf(files) {
  const merged = await PDFDocument.create()
  let totalOrig = 0
  for (const file of files) {
    totalOrig += file.size
    const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
    const copied = await merged.copyPages(src, src.getPageIndices())
    copied.forEach((p) => merged.addPage(p))
  }
  const bytes = await merged.save({ useObjectStreams: true })
  return toBlobResult(bytes, 'merged.pdf', 'application/pdf', totalOrig)
}

export function parsePageRange(rangeStr, totalPages) {
  const pages = new Set()
  const parts = rangeStr.split(',').map((s) => s.trim()).filter(Boolean)
  for (const part of parts) {
    if (part.includes('-')) {
      const [a, b] = part.split('-').map((n) => parseInt(n.trim(), 10))
      if (!isNaN(a) && !isNaN(b)) {
        for (let i = Math.max(1, a); i <= Math.min(totalPages, b); i++) pages.add(i)
      }
    } else {
      const n = parseInt(part, 10)
      if (!isNaN(n) && n >= 1 && n <= totalPages) pages.add(n)
    }
  }
  return Array.from(pages).sort((a, b) => a - b)
}

export async function splitPdf(file, mode = 'all', rangeStr = '') {
  const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const total = src.getPageCount()

  if (mode === 'range' && rangeStr.trim()) {
    const selected = parsePageRange(rangeStr, total)
    if (!selected.length) throw new Error('No valid pages in range.')
    const out = await PDFDocument.create()
    const copied = await out.copyPages(src, selected.map((p) => p - 1))
    copied.forEach((p) => out.addPage(p))
    const bytes = await out.save({ useObjectStreams: true })
    return toBlobResult(bytes, `split-${file.name}`, 'application/pdf', file.size)
  }

  const zip = new JSZip()
  for (let i = 0; i < total; i++) {
    const out = await PDFDocument.create()
    const [copied] = await out.copyPages(src, [i])
    out.addPage(copied)
    zip.file(`page-${i + 1}.pdf`, await out.save({ useObjectStreams: true }))
  }
  const blob = await zip.generateAsync({ type: 'blob' })
  return {
    url: URL.createObjectURL(blob),
    filename: `${file.name.replace(/\.pdf$/i, '')}-split.zip`,
    processedSize: blob.size,
    originalSize: file.size,
  }
}

export async function deletePdfPages(file, pagesToDelete) {
  const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const keep = src.getPageIndices().filter((idx) => !pagesToDelete.includes(idx + 1))
  if (!keep.length) throw new Error('Cannot delete all pages from a PDF.')
  const out = await PDFDocument.create()
  const copied = await out.copyPages(src, keep)
  copied.forEach((p) => out.addPage(p))
  const bytes = await out.save({ useObjectStreams: true })
  return toBlobResult(bytes, `edited-${file.name}`, 'application/pdf', file.size)
}

export async function extractPdfPages(file, pagesToExtract) {
  const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const indices = pagesToExtract.map((p) => p - 1).filter((i) => i >= 0 && i < src.getPageCount())
  if (!indices.length) throw new Error('Select at least one page to extract.')
  const out = await PDFDocument.create()
  const copied = await out.copyPages(src, indices)
  copied.forEach((p) => out.addPage(p))
  const bytes = await out.save({ useObjectStreams: true })
  return toBlobResult(bytes, `extracted-${file.name}`, 'application/pdf', file.size)
}

export async function organizePdf(file, pageItems) {
  const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  if (!pageItems.length) throw new Error('At least one page must remain.')
  const out = await PDFDocument.create()
  for (const item of pageItems) {
    const [copied] = await out.copyPages(src, [item.pageNumber - 1])
    if (item.rotation) {
      const current = copied.getRotation().angle
      copied.setRotation(degrees((current + item.rotation) % 360))
    }
    out.addPage(copied)
  }
  const bytes = await out.save({ useObjectStreams: true })
  return toBlobResult(bytes, `organized-${file.name}`, 'application/pdf', file.size)
}

export async function compressPdf(file, level = 'recommended') {
  const buf = await file.arrayBuffer()
  if (level === 'less') {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true })
    const bytes = await doc.save({ useObjectStreams: true })
    return toBlobResult(bytes, `compressed-${file.name}`, 'application/pdf', file.size)
  }

  // For recommended/extreme, rasterize pages at controlled DPI & JPEG quality
  const scale = level === 'extreme' ? 1.0 : 1.5
  const quality = level === 'extreme' ? 0.55 : 0.78
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise
  const out = await PDFDocument.create()

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    const jpgDataUrl = canvas.toDataURL('image/jpeg', quality)
    const jpgBytes = await fetch(jpgDataUrl).then((r) => r.arrayBuffer())
    const img = await out.embedJpg(jpgBytes)
    const p = out.addPage([viewport.width, viewport.height])
    p.drawImage(img, { x: 0, y: 0, width: viewport.width, height: viewport.height })
  }
  const bytes = await out.save({ useObjectStreams: true })
  return toBlobResult(bytes, `compressed-${file.name}`, 'application/pdf', file.size)
}

export async function repairPdf(file) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const out = await PDFDocument.create()
  const copied = await out.copyPages(doc, doc.getPageIndices())
  copied.forEach((p) => out.addPage(p))
  const bytes = await out.save({ useObjectStreams: true })
  return toBlobResult(bytes, `repaired-${file.name}`, 'application/pdf', file.size)
}

export async function cropPdf(file, marginPt = 36) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const m = Math.min(marginPt, Math.floor(Math.min(width, height) / 3))
    page.setCropBox(m, m, width - m * 2, height - m * 2)
  }
  const bytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(bytes, `cropped-${file.name}`, 'application/pdf', file.size)
}

export async function rotatePdf(file, deg = 90) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  for (const page of doc.getPages()) {
    const current = page.getRotation().angle
    page.setRotation(degrees((current + deg) % 360))
  }
  const bytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(bytes, `rotated-${file.name}`, 'application/pdf', file.size)
}

export async function watermarkPdf(file, text = 'CONFIDENTIAL', opacity = 0.25) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.HelveticaBold)
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const size = Math.max(24, Math.min(width, height) / 10)
    page.drawText(text, {
      x: width / 6,
      y: height / 2,
      size,
      font,
      color: rgb(0.45, 0.45, 0.5),
      opacity,
      rotate: degrees(35),
    })
  }
  const bytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(bytes, `watermarked-${file.name}`, 'application/pdf', file.size)
}

export async function addPageNumbers(file, position = 'bottom') {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const pages = doc.getPages()
  pages.forEach((page, idx) => {
    const { width, height } = page.getSize()
    const label = `${idx + 1} / ${pages.length}`
    page.drawText(label, {
      x: width / 2 - font.widthOfTextAtSize(label, 11) / 2,
      y: position === 'top' ? height - 28 : 20,
      size: 11,
      font,
      color: rgb(0.25, 0.25, 0.3),
    })
  })
  const bytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(bytes, `numbered-${file.name}`, 'application/pdf', file.size)
}

export async function signPdf(file, signatureDataUrl, pageNumber = 1) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const pngBytes = await fetch(signatureDataUrl).then((r) => r.arrayBuffer())
  const sigImg = await doc.embedPng(pngBytes)
  const pages = doc.getPages()
  const target = pages[Math.min(Math.max(1, pageNumber), pages.length) - 1]
  const { width } = target.getSize()
  const sigW = 150
  const sigH = (sigImg.height / sigImg.width) * sigW
  target.drawImage(sigImg, { x: width - sigW - 40, y: 40, width: sigW, height: sigH })
  const bytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(bytes, `signed-${file.name}`, 'application/pdf', file.size)
}

export async function imagesToPdf(files) {
  const doc = await PDFDocument.create()
  let totalOrig = 0
  for (const file of files) {
    totalOrig += file.size
    const bytes = await file.arrayBuffer()
    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')
    const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
    const page = doc.addPage([img.width, img.height])
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
  }
  const outBytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(outBytes, 'images.pdf', 'application/pdf', totalOrig)
}

export async function addImagesToPdf(pdfFile, imageFiles) {
  const doc = await PDFDocument.load(await pdfFile.arrayBuffer(), { ignoreEncryption: true })
  let totalOrig = pdfFile.size
  for (const imgFile of imageFiles) {
    totalOrig += imgFile.size
    const bytes = await imgFile.arrayBuffer()
    const isPng = imgFile.type === 'image/png' || imgFile.name.toLowerCase().endsWith('.png')
    const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
    const page = doc.addPage([img.width, img.height])
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
  }
  const outBytes = await doc.save({ useObjectStreams: true })
  return toBlobResult(outBytes, `with-images-${pdfFile.name}`, 'application/pdf', totalOrig)
}

export async function pdfToImages(file, format = 'jpeg') {
  const buf = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise
  const mime = format === 'png' ? 'image/png' : 'image/jpeg'
  const ext = format === 'png' ? 'png' : 'jpg'

  if (pdf.numPages === 1) {
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    const blob = await new Promise((res) => canvas.toBlob(res, mime, 0.92))
    return {
      url: URL.createObjectURL(blob),
      filename: `${file.name.replace(/\.pdf$/i, '')}.${ext}`,
      processedSize: blob.size,
      originalSize: file.size,
    }
  }

  const zip = new JSZip()
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    const blob = await new Promise((res) => canvas.toBlob(res, mime, 0.92))
    zip.file(`page-${i}.${ext}`, blob)
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' })
  return {
    url: URL.createObjectURL(zipBlob),
    filename: `${file.name.replace(/\.pdf$/i, '')}-${ext}.zip`,
    processedSize: zipBlob.size,
    originalSize: file.size,
  }
}

export async function pdfToText(file) {
  const buf = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise
  let fullText = ''
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const strings = content.items.map((item) => item.str)
    fullText += `--- Page ${i} ---\n${strings.join(' ')}\n\n`
  }
  const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' })
  return {
    url: URL.createObjectURL(blob),
    filename: `${file.name.replace(/\.pdf$/i, '')}.txt`,
    processedSize: blob.size,
    originalSize: file.size,
    textPreview: fullText.slice(0, 4000),
  }
}
