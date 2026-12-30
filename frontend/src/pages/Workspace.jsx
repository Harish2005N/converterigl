import { useEffect, useRef, useState } from 'react'
import { Download, FileArchive, Loader2, RotateCcw, Trash2, Wand2, ImageOff } from 'lucide-react'
import Dropzone from '../components/Dropzone'
import Compare from '../components/Compare'
import { processImages } from '../services/api'

const BASE = { quality: 80, output_format: 'keep', width: '', height: '', keep_aspect: true, background: '#ffffff',
  brightness: 0, contrast: 0, saturation: 0, sharpness: 0, denoise: 0, auto: false, auto_strength: 70 }
const defaults = mode => ({ ...BASE, quality: mode === 'compress' ? 80 : 92,
  output_format: mode === 'convert' ? 'webp' : 'keep', auto: mode === 'enhance' })
const TITLES = { compress: 'Image compressor', enhance: 'Image enhancer', convert: 'Image converter', batch: 'Batch processing' }
const fmt = b => b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`
const save = (url, name) => Object.assign(document.createElement('a'), { href: url, download: name }).click()

export default function Workspace({ page, initial, limits, toast }) {
  const batch = page === 'batch'
  const [mode, setMode] = useState(batch ? 'compress' : page)
  const [items, setItems] = useState([])
  const [s, setS] = useState(() => defaults(mode))
  const [target, setTarget] = useState('')
  const [unit, setUnit] = useState(1)
  const [out, setOut] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setS(old => ({ ...old, [k]: v }))

  const urls = useRef([])
  const add = files => {
    if (busy) return
    const good = files.filter(f => {
      const ok = /\.(jpe?g|png|webp)$/i.test(f.name) && f.size <= limits.max_upload_mb * 1048576
      if (!ok) toast(`${f.name}: use JPG, PNG or WebP up to ${limits.max_upload_mb} MB.`, true)
      return ok
    }).map(file => { const url = URL.createObjectURL(file); urls.current.push(url); return { file, url } })
    if (!good.length) return
    setOut(null)
    setItems(old => (batch ? [...old, ...good] : good).slice(0, limits.max_batch_files))
  }
  useEffect(() => { if (initial?.length) add(initial) }, [])
  // Release browser memory when files or results are replaced.
  useEffect(() => () => urls.current.forEach(u => URL.revokeObjectURL(u)), [])
  useEffect(() => () => { out?.results.forEach(r => r.url && URL.revokeObjectURL(r.url)); out?.zip && URL.revokeObjectURL(out.zip) }, [out])

  const clear = () => { urls.current.forEach(u => URL.revokeObjectURL(u)); urls.current = []; setItems([]); setOut(null) }
  const run = async () => {
    setBusy(true); setOut(null)
    try {
      const settings = { ...s, target_kb: mode === 'compress' && target ? target * unit : '' }
      const result = await processImages(mode, items.map(i => i.file), settings, batch)
      setOut(result)
      const failed = result.results.filter(r => r.error).length
      toast(failed ? `${failed} file(s) failed. See the list.` : 'Images processed.', failed > 0)
    } catch (e) { toast(e.message, true) }
    setBusy(false)
  }

  const slider = (key, label, min = 0, max = 100) => (
    <label key={key} className="block">{label}: <b>{s[key]}</b>
      <input type="range" min={min} max={max} value={s[key]} onChange={e => set(key, +e.target.value)} /></label>)
  const check = (key, label) => (
    <label className="flex items-center gap-2"><input type="checkbox" checked={s[key]} onChange={e => set(key, e.target.checked)} />{label}</label>)
  const one = out?.results[0]

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">{TITLES[page]}</h1>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <Dropzone multiple={batch} onFiles={add} />
          {!items.length && <div className="card flex flex-col items-center gap-2 text-slate-500"><ImageOff />No images yet. Add one to begin.</div>}
          {items.length > 0 && !out && (
            <div className="card grid gap-3 sm:grid-cols-2">
              {items.map(i => <figure key={i.url} className={batch ? '' : 'sm:col-span-2'}>
                <img src={i.url} alt={i.file.name} className={`w-full rounded-lg object-contain ${batch ? 'h-36' : 'max-h-96'}`} />
                <figcaption className="truncate text-sm">{i.file.name} ({fmt(i.file.size)})</figcaption></figure>)}
            </div>)}
          {out && !batch && one && (
            <div className="card space-y-4">
              <Compare before={items[0].url} after={one.url} />
              <dl className="grid grid-cols-3 gap-3 text-center">
                {[['Original', fmt(one.original_size), `${one.original_width} × ${one.original_height}`],
                  ['Final', fmt(one.size), `${one.width} × ${one.height}`],
                  [one.reduction >= 0 ? 'Smaller by' : 'Larger by', `${Math.abs(one.reduction)}%`, mode === 'compress' ? `Quality ${one.quality}` : '']].map(([a, b, c]) =>
                  <div key={a}><dt className="text-sm text-slate-500">{a}</dt><dd className="text-xl font-bold">{b}</dd><dd className="text-sm">{c}</dd></div>)}
              </dl>
              <p role="status" className={one.target_met === false ? 'text-amber-600' : 'text-emerald-600'}>{one.message}</p>
              <button className="btn w-full" onClick={() => save(one.url, one.filename)}><Download size={18} />Download image</button>
            </div>)}
          {out && batch && (
            <div className="card space-y-3">
              <button className="btn w-full" onClick={() => save(out.zip, 'processed_images.zip')}><FileArchive size={18} />Download all as ZIP</button>
              {out.results.map(r => <div key={r.index} className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                <img src={r.url || items[r.index]?.url} alt="" className="h-16 w-16 rounded-lg object-cover" />
                <div className="min-w-0 flex-1 text-sm"><p className="truncate font-semibold">{r.filename || r.source}</p>
                  {r.error ? <p className="text-red-600">{r.error}</p> : <>
                    <p>{fmt(r.original_size)} to {fmt(r.size)} ({r.reduction}% saved), {r.width} × {r.height}</p><p className="text-slate-500">{r.message}</p></>}</div>
                {r.url && <><a className="btn-ghost" href={items[r.index].url} target="_blank" rel="noreferrer">Original</a>
                  <a className="btn-ghost" href={r.url} target="_blank" rel="noreferrer">Result</a>
                  <button className="btn-ghost" aria-label={`Download ${r.filename}`} onClick={() => save(r.url, r.filename)}><Download size={18} /></button></>}
              </div>)}
            </div>)}
        </div>
        <aside className="card h-fit space-y-4">
          <h2 className="text-lg font-bold">Settings</h2>
          {batch && <label className="block">Action
            <select value={mode} onChange={e => { setMode(e.target.value); setS(defaults(e.target.value)); setOut(null) }}>
              <option value="compress">Compress</option><option value="enhance">Enhance</option><option value="convert">Convert</option></select></label>}
          <label className="block">Output format
            <select value={s.output_format} onChange={e => set('output_format', e.target.value)}>
              {mode !== 'convert' && <option value="keep">Same as original</option>}
              <option value="jpg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
          {slider('quality', 'Quality', 10)}
          {mode === 'compress' && <>
            <div>Target size (optional)<div className="flex gap-2">
              <input type="number" min="1" step="any" value={target} onChange={e => setTarget(e.target.value)} aria-label="Target size" />
              <select value={unit} onChange={e => setUnit(+e.target.value)} aria-label="Unit"><option value="1">KB</option><option value="1024">MB</option></select></div></div>
            <div className="flex gap-2">{['width', 'height'].map(k => <label key={k} className="capitalize">{k} (px)
              <input type="number" min="1" value={s[k]} onChange={e => set(k, e.target.value)} /></label>)}</div>
            {check('keep_aspect', 'Keep aspect ratio')}</>}
          {mode === 'enhance' && <>
            {check('auto', 'Automatic enhancement')}
            {s.auto && slider('auto_strength', 'Auto strength')}
            {slider('brightness', 'Brightness', -100)}{slider('contrast', 'Contrast', -100)}{slider('saturation', 'Saturation', -100)}
            {slider('sharpness', 'Sharpness')}{slider('denoise', 'Noise reduction')}</>}
          <label className="flex items-center justify-between gap-2">JPG background for transparency
            <input type="color" value={s.background} onChange={e => set('background', e.target.value)} /></label>
          <button className="btn w-full" disabled={!items.length || busy} onClick={run}>
            {busy ? <><Loader2 size={18} className="animate-spin" />Processing</> : <><Wand2 size={18} />Process {batch ? 'images' : 'image'}</>}</button>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => { setS(defaults(mode)); setTarget(''); setUnit(1) }}><RotateCcw size={16} />Reset</button>
            <button className="btn-ghost" disabled={!items.length || busy} onClick={clear}><Trash2 size={16} />Clear all</button></div>
        </aside>
      </div>
    </div>
  )
}
