import { useCallback, useRef, useState } from 'react'
export default function useToast() {
  const [toast, setToast] = useState(null)
  const timer = useRef()
  const show = useCallback((text, error = false) => {
    clearTimeout(timer.current)
    setToast({ text, error })
    timer.current = setTimeout(() => setToast(null), 4500)
  }, [])
  return [toast, show]
}
