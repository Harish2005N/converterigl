async function check(res) {
  if (res.ok) return res
  const body = await res.json().catch(() => null)
  const detail = body?.detail
  throw new Error(Array.isArray(detail) ? detail.map(d => `${d.loc.at(-1)}: ${d.msg}`).join(', ')
    : detail || 'Server unavailable. Check that the backend is running.')
}
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const call = (url, options) => fetch(`${API_BASE}${url}`, options).catch(() => { throw new Error('Cannot reach the server.') }).then(check)

export const health = () => call('/api/health').then(r => r.json())

// Fetching a result also deletes it on the server; the browser keeps the only copy.
const grab = id => call(`/api/download/${id}`).then(r => r.blob()).then(URL.createObjectURL)

export async function processImages(mode, files, settings, batch) {
  const form = new FormData()
  files.forEach(f => form.append(batch ? 'files' : 'file', f))
  if (batch) form.append('mode', mode)
  Object.entries(settings).forEach(([k, v]) => v !== '' && form.append(k, v))
  const data = await call(`/api/${batch ? 'batch-process' : mode}`, { method: 'POST', body: form }).then(r => r.json())
  const results = batch ? data.results : [{ ...data, index: 0, source: files[0].name }]
  for (const r of results) if (r.file_id) r.url = await grab(r.file_id)
  return { results, zip: batch ? await grab(data.zip_id) : null }
}

export async function convertDocumentServer(endpoint, file) {
  const form = new FormData()
  form.append('file', file)
  const data = await call(`/api/${endpoint}`, { method: 'POST', body: form }).then(r => r.json())
  const url = await grab(data.file_id)
  return {
    url,
    filename: data.filename,
    originalSize: data.original_size || file.size,
    processedSize: data.processed_size || 0,
  }
}
