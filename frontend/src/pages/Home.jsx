import { useMemo, useState } from 'react'
import { Search, ShieldCheck, UploadCloud, Zap } from 'lucide-react'
import { CATEGORIES, TOOLS } from '../data/tools'
import ToolCard from '../components/ToolCard'

export default function Home({ navigate, onQuickDrop }) {
  const [query, setQuery] = useState('')
  const [drag, setDrag] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return TOOLS
    return TOOLS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    )
  }, [query])

  const popular = useMemo(() => TOOLS.filter((t) => t.popular), [])

  const handleDrop = (e) => {
    e.preventDefault()
    setDrag(false)
    const files = Array.from(e.dataTransfer.files || [])
    if (files.length) onQuickDrop(files)
  }

  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-indigo-50 via-white to-sky-50 px-6 py-12 text-center shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/30 sm:px-12 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            <ShieldCheck size={14} /> Privacy-First • Browser-Powered
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
            Every Tool You Need to Work with PDF &amp; Images
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300 sm:text-lg">
            Convert, compress, edit, and manage your documents effortlessly. Fast, secure, and simple.
          </p>

          {/* Search Bar */}
          <div className="relative mx-auto mt-8 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools (e.g. Merge PDF, Compress, JPG to PDF, Resize)..."
              className="w-full rounded-2xl border border-slate-300 bg-white py-3.5 pl-11 pr-4 text-sm shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Quick Dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={handleDrop}
            className={`mx-auto mt-6 max-w-xl rounded-2xl border-2 border-dashed px-6 py-5 transition ${
              drag
                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40'
                : 'border-slate-300/90 bg-white/70 dark:border-slate-700 dark:bg-slate-900/50'
            }`}
          >
            <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
              <UploadCloud className="text-indigo-600 dark:text-indigo-400" size={20} />
              <span className="text-sm text-slate-600 dark:text-slate-300">
                Quick start: drop a PDF or Image here to jump straight to compression
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Search Results or Categorized Sections */}
      {query.trim() ? (
        <section>
          <h2 className="mb-5 text-xl font-bold text-slate-900 dark:text-white">
            Search Results ({filtered.length})
          </h2>
          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No tools matched "{query}". Try another keyword.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((t) => (
                <ToolCard key={t.id} tool={t} onClick={navigate} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Popular Tools */}
          <section>
            <div className="mb-5 flex items-center gap-2">
              <Zap className="text-amber-500" size={20} />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Popular Tools</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {popular.map((t) => (
                <ToolCard key={t.id} tool={t} onClick={navigate} />
              ))}
            </div>
          </section>

          {/* Categories */}
          <div id="pdf-tools" className="space-y-12">
            {CATEGORIES.map((cat) => {
              const items = TOOLS.filter((t) => t.category === cat.id)
              const anchorId =
                cat.id === 'image-tools'
                  ? 'image-tools'
                  : cat.id === 'document-converter'
                  ? 'document-tools'
                  : undefined
              return (
                <section key={cat.id} id={anchorId}>
                  <h2 className="mb-5 text-xl font-bold text-slate-900 dark:text-white">
                    {cat.label}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {items.map((t) => (
                      <ToolCard key={t.id} tool={t} onClick={navigate} />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
