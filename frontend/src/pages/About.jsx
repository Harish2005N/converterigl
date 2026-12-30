import Steps from '../components/Steps'
export default function About() {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">About</h1>
      <Steps />
      <div className="card max-w-3xl space-y-3">
        <p>Compression uses Pillow. JPG and WebP lower encoding quality; When compressing, PNG below 100% reduces the number of colours. Enhancement uses Pillow and OpenCV.</p>
        <p>There is no database or account. Results are deleted from the server as soon as your browser receives them, and unfetched files are removed within 15 minutes.</p>
      </div>
    </div>
  )
}
