import { useEffect, useState } from 'react'
import Header from './components/Header'
import Footer from './components/Footer'
import Home from './pages/Home'
import ToolPage from './pages/ToolPage'
import About from './pages/About'
import useToast from './hooks/useToast'
import { findToolBySlug } from './data/tools'

function InfoPage({ title, children }) {
  return (
    <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname || '/')
  const [initialFiles, setInitialFiles] = useState([])
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [toast, showToast] = useToast()

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])

  const tool = findToolBySlug(path)

  useEffect(() => {
    document.title = tool
      ? `${tool.title} — ConverterIGL`
      : 'ConverterIGL — All-in-One PDF & Image Toolkit'
  }, [tool])

  const navigate = (to, files = []) => {
    setInitialFiles(files)
    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to)
      setPath(to)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleQuickDrop = (files) => {
    const first = files[0]
    if (first?.type === 'application/pdf' || first?.name?.toLowerCase().endsWith('.pdf')) {
      navigate('/compress-pdf', files)
    } else {
      navigate('/image-compressor', files)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header path={path} navigate={(to) => navigate(to)} dark={dark} setDark={setDark} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {tool ? (
          <ToolPage
            key={tool.id}
            tool={tool}
            initialFiles={initialFiles}
            navigate={(to) => navigate(to)}
            toast={showToast}
          />
        ) : path === '/about' ? (
          <About />
        ) : path === '/contact' ? (
          <InfoPage title="Contact ConverterIGL">
            <p>Have feedback, bug reports, or feature requests for ConverterIGL?</p>
            <p>Reach out via GitHub at <a className="text-indigo-600 underline" href="https://github.com/Harish2005N/converterigl" target="_blank" rel="noreferrer">github.com/Harish2005N/converterigl</a>.</p>
          </InfoPage>
        ) : path === '/privacy' ? (
          <InfoPage title="Privacy Policy">
            <p>Most ConverterIGL tools run 100% locally in your browser. Your files never leave your device for client-side PDF and image operations.</p>
            <p>For server-assisted tools (such as Image Quality Enhancer), uploaded files are processed in temporary memory/storage and automatically deleted after retrieval or TTL expiration.</p>
          </InfoPage>
        ) : path === '/terms' ? (
          <InfoPage title="Terms of Service">
            <p>ConverterIGL is provided as-is for personal and professional document and image processing.</p>
            <p>Only upload or unlock files that you own or have authorization to modify.</p>
          </InfoPage>
        ) : (
          <Home navigate={(to) => navigate(to)} onQuickDrop={handleQuickDrop} />
        )}
      </main>

      <Footer navigate={(to) => navigate(to)} />

      {toast && (
        <div
          role="alert"
          className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
            toast.error ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}
