import { FileStack } from 'lucide-react'

export default function Footer({ navigate }) {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <FileStack size={18} />
              </span>
              ConverterIGL
            </div>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              All-in-one PDF &amp; Image toolkit. Fast, privacy-first processing right in your browser.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Popular Tools</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li><button onClick={() => navigate('/merge-pdf')} className="hover:text-indigo-600">Merge PDF</button></li>
              <li><button onClick={() => navigate('/split-pdf')} className="hover:text-indigo-600">Split PDF</button></li>
              <li><button onClick={() => navigate('/compress-pdf')} className="hover:text-indigo-600">Compress PDF</button></li>
              <li><button onClick={() => navigate('/image-compressor')} className="hover:text-indigo-600">Image Compressor</button></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Categories</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li><button onClick={() => navigate('/pdf-to-jpg')} className="hover:text-indigo-600">PDF Converter</button></li>
              <li><button onClick={() => navigate('/image-converter')} className="hover:text-indigo-600">Image Tools</button></li>
              <li><button onClick={() => navigate('/word-to-pdf')} className="hover:text-indigo-600">Document Converter</button></li>
              <li><button onClick={() => navigate('/sign-pdf')} className="hover:text-indigo-600">PDF Editor</button></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Company</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li><button onClick={() => navigate('/about')} className="hover:text-indigo-600">About ConverterIGL</button></li>
              <li><button onClick={() => navigate('/privacy')} className="hover:text-indigo-600">Privacy Policy</button></li>
              <li><button onClick={() => navigate('/terms')} className="hover:text-indigo-600">Terms of Service</button></li>
              <li><button onClick={() => navigate('/contact')} className="hover:text-indigo-600">Contact Us</button></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          &copy; {new Date().getFullYear()} ConverterIGL. All rights reserved. Files processed locally never leave your device.
        </div>
      </div>
    </footer>
  )
}
