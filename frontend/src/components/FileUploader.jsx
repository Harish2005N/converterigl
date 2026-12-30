import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, FileText, Trash2, UploadCloud } from 'lucide-react'

export const formatBytes = (bytes) => {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`
}

export default function FileUploader({
  files,
  setFiles,
  accept,
  multiple = false,
  maxMb = 50,
  onError,
}) {
  const inputRef = useRef(null)
  const [drag, setDrag] = useState(false)

  const addFiles = (incoming) => {
    const list = Array.from(incoming || [])
    if (!list.length) return

    const valid = []
    for (const file of list) {
      if (file.size > maxMb * 1024 * 1024) {
        onError?.(`${file.name} exceeds the ${maxMb} MB limit.`)
        continue
      }
      valid.push(file)
    }
    if (!valid.length) return
    setFiles(multiple ? [...files, ...valid] : [valid[0]])
  }

  const move = (idx, dir) => {
    const next = [...files]
    const target = idx + dir
    if (target < 0 || target >= next.length) return
    ;[next[idx], next[target]] = [next[target], next[idx]]
    setFiles(next)
  }

  const remove = (idx) => setFiles(files.filter((_, i) => i !== idx))

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
          drag
            ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
            : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => { addFiles(e.target.files); e.target.value = '' }}
        />
        <UploadCloud className="mx-auto h-10 w-10 text-indigo-600 dark:text-indigo-400" />
        <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
          Drop {multiple ? 'files' : 'a file'} here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Accepted: {accept || 'All files'} • Max {maxMb} MB per file
        </p>
      </div>

      {files.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {files.map((f, idx) => (
            <li key={`${f.name}-${idx}`} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="shrink-0 text-indigo-600 dark:text-indigo-400" size={18} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{f.name}</p>
                  <p className="text-xs text-slate-500">{formatBytes(f.size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {multiple && files.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      aria-label="Move up"
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(idx, 1)}
                      disabled={idx === files.length - 1}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      aria-label="Move down"
                    >
                      <ArrowDown size={15} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  aria-label="Remove file"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
