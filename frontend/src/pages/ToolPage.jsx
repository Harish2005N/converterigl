import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, Loader2, Play, RotateCw, Trash2 } from 'lucide-react'
import FileUploader from '../components/FileUploader'
import ResultCard from '../components/ResultCard'
import { convertDocumentServer, processImages } from '../services/api'
import {
  addImagesToPdf,
  addPageNumbers,
  compressPdf,
  cropPdf,
  deletePdfPages,
  extractPdfPages,
  imagesToPdf,
  mergePdf,
  organizePdf,
  pdfToImages,
  pdfToText,
  renderPdfThumbnails,
  repairPdf,
  rotatePdf,
  signPdf,
  splitPdf,
  watermarkPdf,
} from '../services/pdfEngine'
import { compressImagesClient, convertImageClient, resizeImageClient } from '../services/imageEngine'
import { excelToPdf, wordToPdf } from '../services/docEngine'

export default function ToolPage({ tool, initialFiles = [], navigate, toast }) {
  const [files, setFiles] = useState(initialFiles)
  const [extraImages, setExtraImages] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  // Settings state
  const [compressionLevel, setCompressionLevel] = useState('recommended')
  const [splitMode, setSplitMode] = useState('all')
  const [pageRange, setPageRange] = useState('')
  const [rotateDeg, setRotateDeg] = useState(90)
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL')
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.25)
  const [pageNumPos, setPageNumPos] = useState('bottom')
  const [cropMargin, setCropMargin] = useState(36)
  const [resizeW, setResizeW] = useState('')
  const [resizeH, setResizeH] = useState('')
  const [imgFormat, setImgFormat] = useState('webp')
  const [signPage, setSignPage] = useState(1)

  // PDF page thumbnails for page-based tools
  const [thumbs, setThumbs] = useState([])
  const [selectedPages, setSelectedPages] = useState([])
  const [organizedPages, setOrganizedPages] = useState([])

  // Signature canvas
  const sigCanvasRef = useRef(null)
  const drawingRef = useRef(false)

  const isPageTool = ['delete-pdf-pages', 'extract-pdf-pages', 'organize-pdf'].includes(tool.id)

  useEffect(() => {
    setFiles(initialFiles)
    setResult(null)
    setError('')
    setThumbs([])
    setSelectedPages([])
    setOrganizedPages([])
  }, [tool.id, initialFiles])

  useEffect(() => {
    if (!isPageTool || files.length === 0) return
    let cancelled = false
    renderPdfThumbnails(files[0], 24)
      .then(({ thumbs: t }) => {
        if (cancelled) return
        setThumbs(t)
        setOrganizedPages(t.map((p) => ({ ...p, rotation: 0 })))
      })
      .catch((e) => !cancelled && setError(e.message || 'Could not preview PDF pages.'))
    return () => { cancelled = true }
  }, [isPageTool, files])

  const reset = () => {
    if (result?.url) URL.revokeObjectURL(result.url)
    setFiles([])
    setExtraImages([])
    setResult(null)
    setError('')
    setThumbs([])
    setSelectedPages([])
    setOrganizedPages([])
  }

  const togglePage = (num) => {
    setSelectedPages((prev) =>
      prev.includes(num) ? prev.filter((p) => p !== num) : [...prev, num].sort((a, b) => a - b)
    )
  }

  const clearSig = () => {
    const c = sigCanvasRef.current
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height)
  }

  const startDraw = (e) => {
    drawingRef.current = true
    const c = sigCanvasRef.current
    const rect = c.getBoundingClientRect()
    const ctx = c.getContext('2d')
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#1e293b'
    ctx.beginPath()
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top)
  }

  const draw = (e) => {
    if (!drawingRef.current) return
    const c = sigCanvasRef.current
    const rect = c.getBoundingClientRect()
    const ctx = c.getContext('2d')
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top)
    ctx.stroke()
  }

  const endDraw = () => { drawingRef.current = false }

  const run = async () => {
    if (!files.length) return setError('Please upload at least one file first.')
    setBusy(true)
    setError('')
    setResult(null)

    try {
      let res
      switch (tool.id) {
        case 'merge-pdf':
          if (files.length < 2) throw new Error('Please upload at least 2 PDF files to merge.')
          res = await mergePdf(files)
          break
        case 'split-pdf':
          res = await splitPdf(files[0], splitMode, pageRange)
          break
        case 'delete-pdf-pages':
          res = await deletePdfPages(files[0], selectedPages)
          break
        case 'extract-pdf-pages':
          res = await extractPdfPages(files[0], selectedPages)
          break
        case 'organize-pdf':
          res = await organizePdf(files[0], organizedPages)
          break
        case 'compress-pdf':
          res = await compressPdf(files[0], compressionLevel)
          break
        case 'repair-pdf':
          res = await repairPdf(files[0])
          break
        case 'crop-pdf':
          res = await cropPdf(files[0], Number(cropMargin) || 36)
          break
        case 'rotate-pdf':
          res = await rotatePdf(files[0], Number(rotateDeg))
          break
        case 'watermark-pdf':
          res = await watermarkPdf(files[0], watermarkText || 'CONFIDENTIAL', Number(watermarkOpacity))
          break
        case 'page-numbers':
          res = await addPageNumbers(files[0], pageNumPos)
          break
        case 'sign-pdf': {
          const dataUrl = sigCanvasRef.current?.toDataURL('image/png')
          if (!dataUrl) throw new Error('Please draw your signature first.')
          res = await signPdf(files[0], dataUrl, Number(signPage) || 1)
          break
        }
        case 'jpg-to-pdf':
        case 'png-to-pdf':
          res = await imagesToPdf(files)
          break
        case 'add-images-to-pdf':
          if (!extraImages.length) throw new Error('Please select at least one image to add.')
          res = await addImagesToPdf(files[0], extraImages)
          break
        case 'pdf-to-jpg':
          res = await pdfToImages(files[0], 'jpeg')
          break
        case 'pdf-to-png':
          res = await pdfToImages(files[0], 'png')
          break
        case 'pdf-to-text':
          res = await pdfToText(files[0])
          break
        case 'image-compressor':
          res = await compressImagesClient(files, compressionLevel)
          break
        case 'image-resizer':
          res = await resizeImageClient(files[0], resizeW, resizeH)
          break
        case 'image-converter':
          res = await convertImageClient(files[0], imgFormat)
          break
        case 'image-enhancer': {
          const data = await processImages('enhance', files, { sharpness: 35, denoise: 20, contrast: 15, auto: true }, files.length > 1)
          const first = data.results[0]
          res = {
            url: data.zip || first.url,
            filename: data.zip ? 'enhanced-images.zip' : `enhanced-${files[0].name}`,
            processedSize: first.processed_size || files[0].size,
            originalSize: files.reduce((a, b) => a + b.size, 0),
          }
          break
        }
        case 'word-to-pdf':
          res = await wordToPdf(files[0])
          break
        case 'excel-to-pdf':
          res = await excelToPdf(files[0])
          break
        case 'powerpoint-to-pdf':
          res = await convertDocumentServer('pptx-to-pdf', files[0])
          break
        case 'pdf-to-word':
          res = await convertDocumentServer('pdf-to-word', files[0])
          break
        default:
          throw new Error(tool.serverRequiredNote || 'This tool requires a dedicated backend service.')
      }
      setResult(res)
      toast?.(`${tool.title} completed!`)
    } catch (e) {
      setError(e.message || 'Processing failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <button
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400"
      >
        <ArrowLeft size={16} /> Back to all tools
      </button>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">{tool.title}</h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{tool.description}</p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {tool.clientSide ? '100% Client-Side Privacy' : 'Server-Assisted'}
          </span>
        </div>

        {tool.serverRequiredNote && (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 shrink-0" size={18} />
            <div>
              <p className="font-semibold">Server Engine Required</p>
              <p className="mt-0.5">{tool.serverRequiredNote}</p>
            </div>
          </div>
        )}

        <div className="mt-6 space-y-6">
          <FileUploader
            files={files}
            setFiles={setFiles}
            accept={tool.accept}
            multiple={tool.multiple}
            onError={setError}
          />

          {/* Tool-specific settings */}
          {files.length > 0 && !result && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/50">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Options</h2>

              {(tool.id === 'compress-pdf' || tool.id === 'image-compressor') && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { id: 'extreme', title: 'Extreme Compression', desc: 'Smallest size, lower quality' },
                    { id: 'recommended', title: 'Recommended', desc: 'Best balance of size & quality' },
                    { id: 'less', title: 'Less Compression', desc: 'High quality, moderate reduction' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCompressionLevel(opt.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        compressionLevel === opt.id
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{opt.title}</p>
                      <p className="text-xs text-slate-500">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              )}

              {tool.id === 'split-pdf' && (
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setSplitMode('all')}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium ${
                        splitMode === 'all' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300'
                      }`}
                    >
                      Split Every Page (ZIP)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitMode('range')}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium ${
                        splitMode === 'range' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300'
                      }`}
                    >
                      Extract Range
                    </button>
                  </div>
                  {splitMode === 'range' && (
                    <input
                      type="text"
                      value={pageRange}
                      onChange={(e) => setPageRange(e.target.value)}
                      placeholder="e.g. 1-3, 5"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  )}
                </div>
              )}

              {tool.id === 'rotate-pdf' && (
                <div className="flex gap-2">
                  {[90, 180, 270].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRotateDeg(d)}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium ${
                        rotateDeg === d ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300'
                      }`}
                    >
                      {d}&deg; Clockwise
                    </button>
                  ))}
                </div>
              )}

              {tool.id === 'watermark-pdf' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="Watermark text"
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                  <label className="flex items-center gap-3 text-sm">
                    Opacity ({Math.round(watermarkOpacity * 100)}%)
                    <input
                      type="range"
                      min="0.1"
                      max="0.8"
                      step="0.05"
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(e.target.value)}
                      className="flex-1"
                    />
                  </label>
                </div>
              )}

              {tool.id === 'page-numbers' && (
                <div className="flex gap-3">
                  {['bottom', 'top'].map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPageNumPos(pos)}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium capitalize ${
                        pageNumPos === pos ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300'
                      }`}
                    >
                      {pos} Center
                    </button>
                  ))}
                </div>
              )}

              {tool.id === 'crop-pdf' && (
                <label className="flex items-center gap-3 text-sm">
                  Margin to trim (pt):
                  <input
                    type="number"
                    min="5"
                    max="200"
                    value={cropMargin}
                    onChange={(e) => setCropMargin(e.target.value)}
                    className="w-28 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
              )}

              {tool.id === 'image-resizer' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="number"
                    value={resizeW}
                    onChange={(e) => setResizeW(e.target.value)}
                    placeholder="Width (px)"
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    value={resizeH}
                    onChange={(e) => setResizeH(e.target.value)}
                    placeholder="Height (px)"
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              )}

              {tool.id === 'image-converter' && (
                <div className="flex gap-2">
                  {['webp', 'jpeg', 'png'].map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setImgFormat(fmt)}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium uppercase ${
                        imgFormat === fmt ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              )}

              {tool.id === 'add-images-to-pdf' && (
                <div>
                  <label className="mb-2 block text-sm font-medium">Select JPG/PNG images to append:</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                    multiple
                    onChange={(e) => setExtraImages(Array.from(e.target.files || []))}
                    className="text-sm"
                  />
                </div>
              )}

              {tool.id === 'sign-pdf' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Draw your signature below:</span>
                    <button type="button" onClick={clearSig} className="text-xs text-indigo-600 hover:underline">
                      Clear
                    </button>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={420}
                    height={140}
                    onMouseDown={startDraw}
                    onMouseMove={draw}
                    onMouseUp={endDraw}
                    onMouseLeave={endDraw}
                    className="w-full max-w-md cursor-crosshair rounded-xl border border-slate-300 bg-white"
                  />
                  <label className="flex items-center gap-2 text-sm">
                    Place on page:
                    <input
                      type="number"
                      min="1"
                      value={signPage}
                      onChange={(e) => setSignPage(e.target.value)}
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                </div>
              )}

              {/* Interactive Page Grid for Delete / Extract / Organize */}
              {isPageTool && thumbs.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    {tool.id === 'organize-pdf'
                      ? 'Rotate or remove pages below:'
                      : 'Click pages to select them:'}
                  </p>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {(tool.id === 'organize-pdf' ? organizedPages : thumbs).map((p, idx) => {
                      const active = selectedPages.includes(p.pageNumber)
                      return (
                        <div
                          key={`${p.pageNumber}-${idx}`}
                          onClick={() => tool.id !== 'organize-pdf' && togglePage(p.pageNumber)}
                          className={`relative cursor-pointer rounded-xl border p-2 text-center transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/30 dark:bg-indigo-950/40'
                              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                          }`}
                        >
                          <img
                            src={p.dataUrl}
                            alt={`Page ${p.pageNumber}`}
                            style={{ transform: `rotate(${p.rotation || 0}deg)` }}
                            className="mx-auto h-24 w-auto rounded object-contain transition-transform"
                          />
                          <p className="mt-1.5 text-xs font-medium">Page {p.pageNumber}</p>
                          {tool.id === 'organize-pdf' && (
                            <div className="mt-1 flex justify-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setOrganizedPages((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, rotation: ((item.rotation || 0) + 90) % 360 } : item
                                    )
                                  )
                                }
                                className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Rotate 90°"
                              >
                                <RotateCw size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOrganizedPages((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="rounded p-1 text-rose-500 hover:bg-rose-50"
                                title="Remove page"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {!result && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy || !files.length}
                onClick={run}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                {busy ? 'Processing...' : `Run ${tool.title}`}
              </button>
              {files.length > 0 && (
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Reset
                </button>
              )}
            </div>
          )}

          <ResultCard result={result} onReset={reset} />
        </div>
      </div>
    </div>
  )
}
