import { Minimize2, Sparkles, RefreshCw, Layers } from 'lucide-react'
import Dropzone from '../components/Dropzone'
import Steps from '../components/Steps'

const CARDS = [['compress', Minimize2, 'Compress', 'Shrink files to a quality level or target size.'],
  ['enhance', Sparkles, 'Enhance', 'Adjust light, colour, sharpness and noise.'],
  ['convert', RefreshCw, 'Convert', 'Switch between JPG, PNG and WebP.'],
  ['batch', Layers, 'Batch', 'Process many images and download one ZIP.']]

export default function Home({ go, start }) {
  return (
    <div className="space-y-10">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div><h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">Fewer megabytes, clearer pictures</h1>
          <p className="mt-4 text-lg text-slate-500">Reduce, enhance and convert images. Your files are kept only temporarily.</p></div>
        <Dropzone multiple onFiles={start} />
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map(([id, Icon, title, text]) => <button key={id} onClick={() => go(id)} className="card text-left transition hover:-translate-y-1 hover:border-indigo-500">
          <Icon className="mb-3 text-violet-600" /><h2 className="font-bold">{title}</h2><p className="text-sm text-slate-500">{text}</p></button>)}
      </section>
      <Steps />
    </div>
  )
}
