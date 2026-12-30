import { CheckCircle2, Download, RotateCcw } from 'lucide-react'
import { formatBytes } from './FileUploader'

export default function ResultCard({ result, onReset }) {
  if (!result) return null
  const { originalSize, processedSize, url, filename, textPreview } = result
  const saved =
    originalSize && processedSize && processedSize < originalSize
      ? Math.round(((originalSize - processedSize) / originalSize) * 100)
      : null

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 dark:border-emerald-900/60 dark:bg-emerald-950/20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">Ready to Download</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {originalSize ? `Original: ${formatBytes(originalSize)} • ` : ''}
              Processed: {formatBytes(processedSize)}
              {saved !== null && saved > 0 ? ` (${saved}% smaller)` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={url}
            download={filename}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <Download size={16} />
            Download {filename}
          </a>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw size={16} />
            Process Another
          </button>
        </div>
      </div>

      {textPreview && (
        <pre className="mt-4 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {textPreview}
        </pre>
      )}
    </div>
  )
}
