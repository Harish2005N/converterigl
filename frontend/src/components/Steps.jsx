export default function Steps() {
  return (
    <section><h2 className="mb-4 text-2xl font-bold">How it works</h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {[['Upload', 'Drop in JPG, PNG or WebP images.'], ['Adjust', 'Choose your settings and process.'], ['Download', 'Compare the result and save it.']].map(([t, d], i) =>
          <li key={t} className="card"><b>{i + 1}. {t}</b><p className="text-slate-500">{d}</p></li>)}
      </ol></section>
  )
}
