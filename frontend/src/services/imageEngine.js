import JSZip from 'jszip'

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(`Could not load image: ${file.name}`))
    }
    img.src = url
  })

const canvasToBlob = (canvas, mime, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, mime, quality))

export async function compressImagesClient(files, level = 'recommended') {
  const quality = level === 'extreme' ? 0.5 : level === 'recommended' ? 0.75 : 0.9
  const maxDim = level === 'extreme' ? 1600 : level === 'recommended' ? 2400 : 4096

  const processOne = async (file) => {
    const img = await loadImage(file)
    let { width, height } = img
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height)
      width = Math.round(width * ratio)
      height = Math.round(height * ratio)
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(img, 0, 0, width, height)
    const mime = file.type === 'image/png' ? 'image/webp' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
    const ext = mime === 'image/webp' ? 'webp' : 'jpg'
    const blob = await canvasToBlob(canvas, mime, quality)
    return { blob, name: `${file.name.replace(/\.[^.]+$/, '')}-compressed.${ext}` }
  }

  if (files.length === 1) {
    const { blob, name } = await processOne(files[0])
    return {
      url: URL.createObjectURL(blob),
      filename: name,
      processedSize: blob.size,
      originalSize: files[0].size,
    }
  }

  const zip = new JSZip()
  let totalOrig = 0
  for (const f of files) {
    totalOrig += f.size
    const { blob, name } = await processOne(f)
    zip.file(name, blob)
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' })
  return {
    url: URL.createObjectURL(zipBlob),
    filename: 'compressed-images.zip',
    processedSize: zipBlob.size,
    originalSize: totalOrig,
  }
}

export async function resizeImageClient(file, targetWidth, targetHeight) {
  const img = await loadImage(file)
  const w = Math.max(1, parseInt(targetWidth, 10) || img.width)
  const h = Math.max(1, parseInt(targetHeight, 10) || img.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').drawImage(img, 0, 0, w, h)
  const mime = file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
  const blob = await canvasToBlob(canvas, mime, 0.92)
  return {
    url: URL.createObjectURL(blob),
    filename: `resized-${file.name}`,
    processedSize: blob.size,
    originalSize: file.size,
  }
}

export async function convertImageClient(file, format = 'webp') {
  const img = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  if (format === 'jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(img, 0, 0)
  const mime = format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg'
  const ext = format === 'jpeg' ? 'jpg' : format
  const blob = await canvasToBlob(canvas, mime, 0.92)
  return {
    url: URL.createObjectURL(blob),
    filename: `${file.name.replace(/\.[^.]+$/, '')}.${ext}`,
    processedSize: blob.size,
    originalSize: file.size,
  }
}
