import { useState } from 'react'
export default function Compare({ before, after }) {
  const [pos, setPos] = useState(50)
  const img = 'absolute inset-0 h-full w-full object-contain'
  const checker = { background: 'repeating-conic-gradient(#cbd5e1 0 25%, #fff 0 50%) 0 0 / 20px 20px' }
  return (
    <div>
      <div className="relative h-72 overflow-hidden rounded-xl sm:h-96">
        <div className="absolute inset-0" style={{ ...checker, clipPath: `inset(0 ${100 - pos}% 0 0)` }}><img src={before} alt="Original" className={img} /></div>
        <div className="absolute inset-0" style={{ ...checker, clipPath: `inset(0 0 0 ${pos}%)` }}><img src={after} alt="Processed" className={img} /></div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-indigo-600" style={{ left: `${pos}%` }} />
      </div>
      <input type="range" min="0" max="100" value={pos} onChange={e => setPos(+e.target.value)} aria-label="Comparison slider" />
      <div className="flex justify-between text-sm text-slate-500"><span>Original</span><span>Processed</span></div>
    </div>
  )
}
