import { useEffect, useState } from 'react'
import { ImageDown, Moon, Sun } from 'lucide-react'
import Home from './pages/Home'
import About from './pages/About'
import Workspace from './pages/Workspace'
import useToast from './hooks/useToast'
import { health } from './services/api'

const NAV = { home: 'Home', compress: 'Compressor', enhance: 'Enhancer', convert: 'Converter', batch: 'Batch', about: 'About' }
const current = () => NAV[location.hash.slice(1)] ? location.hash.slice(1) : 'home'

export default function App() {
  const [page, setPage] = useState(current)
  const [initial, setInitial] = useState([])
  const [limits, setLimits] = useState({ max_upload_mb: 20, max_batch_files: 20 })
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [toast, show] = useToast()
  useEffect(() => {
    const change = () => setPage(current())
    addEventListener('hashchange', change)
    health().then(setLimits).catch(e => show(e.message, true))
    return () => removeEventListener('hashchange', change)
  }, [show])
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); document.documentElement.style.colorScheme = dark ? 'dark' : 'light' }, [dark])
  const go = id => { setInitial([]); location.hash = id }
  const start = files => { const id = files.length > 1 ? 'batch' : 'compress'; setInitial(files); location.hash = id }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <button onClick={() => go('home')} className="mr-auto flex items-center gap-2 font-bold"><ImageDown className="text-indigo-600" />Smart Image</button>
          {Object.entries(NAV).map(([id, label]) => <button key={id} onClick={() => go(id)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${page === id ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{label}</button>)}
          <button onClick={() => setDark(!dark)} className="btn-ghost" aria-label="Toggle dark mode">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {page === 'home' ? <Home go={go} start={start} /> : page === 'about' ? <About />
          : <Workspace key={page} page={page} initial={initial} limits={limits} toast={show} />}
      </main>
      <footer className="border-t border-slate-200 py-5 text-center text-sm text-slate-500 dark:border-slate-800">Smart Image MB Reducer &amp; Quality Enhancer. No permanent image storage.</footer>
      {toast && <div role="alert" className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-white shadow-lg ${toast.error ? 'bg-red-600' : 'bg-emerald-600'}`}>{toast.text}</div>}
    </div>
  )
}
