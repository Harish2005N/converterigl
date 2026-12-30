import { useState } from 'react'
import { UploadCloud } from 'lucide-react'

export default function Dropzone({ onFiles, multiple }) {
  const [over, setOver] = useState(false)
  const take = list => list.length && onFiles(multiple ? [...list] : [list[0]])
  return (
    <label onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files) }}
      className={`flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition focus-within:ring-2 focus-within:ring-indigo-500 ${over ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : 'border-slate-300 dark:border-slate-700'}`}>
      <UploadCloud className="h-10 w-10 text-indigo-500" />
      <p className="font-semibold">Drag and drop {multiple ? 'images' : 'an image'} here</p>
      <span className="btn">Browse files</span>
      <p className="text-sm text-slate-500">JPG, JPEG, PNG or WebP</p>
      <input type="file" className="sr-only" multiple={multiple} accept=".jpg,.jpeg,.png,.webp"
        onChange={e => { take(e.target.files); e.target.value = '' }} />
    </label>
  )
}
