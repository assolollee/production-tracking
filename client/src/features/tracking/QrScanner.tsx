import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Keyboard, X } from 'lucide-react'
import jsQR from 'jsqr'

interface QrScannerProps {
  title: string
  onScan: (value: string) => void
  onClose: () => void
}

type BarcodeDetectorConstructor = new (options?: { formats: string[] }) => {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
}

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor
  }
}

export default function QrScanner({ title, onScan, onClose }: QrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const onScanRef = useRef(onScan)
  const [manual, setManual] = useState('')
  const [message, setMessage] = useState('')
  const [cameraReady, setCameraReady] = useState(false)

  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    let active = true
    let stream: MediaStream | undefined
    let frame = 0
    let lastFallbackScan = 0

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage(window.isSecureContext
          ? 'Browser ini tidak mendukung akses kamera. Masukkan kode secara manual.'
          : 'Akses kamera memerlukan HTTPS atau localhost. Masukkan kode secara manual.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (!active || !videoRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setCameraReady(true)

        const detector = window.BarcodeDetector
          ? new window.BarcodeDetector({ formats: ['qr_code'] })
          : undefined
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d', { willReadFrequently: true })

        const scan = async () => {
          if (!active || !videoRef.current) return
          try {
            let rawValue: string | undefined

            if (detector) {
              const codes = await detector.detect(videoRef.current)
              rawValue = codes[0]?.rawValue
            } else if (context && videoRef.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
              const now = performance.now()
              if (now - lastFallbackScan >= 180) {
                lastFallbackScan = now
                const width = videoRef.current.videoWidth
                const height = videoRef.current.videoHeight
                if (width && height) {
                  canvas.width = width
                  canvas.height = height
                  context.drawImage(videoRef.current, 0, 0, width, height)
                  const image = context.getImageData(0, 0, width, height)
                  rawValue = jsQR(image.data, width, height, { inversionAttempts: 'attemptBoth' })?.data
                }
              }
            }

            if (rawValue) {
              onScanRef.current(rawValue)
              return
            }
          } catch {
            setMessage('QR belum terbaca, arahkan kamera ke kode dengan lebih jelas.')
          }
          frame = window.requestAnimationFrame(scan)
        }
        scan()
      } catch (error) {
        const cameraError = error as DOMException
        if (cameraError.name === 'NotAllowedError' || cameraError.name === 'SecurityError') {
          setMessage('Akses kamera ditolak. Aktifkan izin kamera di browser, lalu coba lagi.')
        } else if (cameraError.name === 'NotFoundError' || cameraError.name === 'DevicesNotFoundError') {
          setMessage('Kamera tidak ditemukan pada perangkat ini.')
        } else if (cameraError.name === 'NotReadableError') {
          setMessage('Kamera sedang digunakan aplikasi lain atau tidak dapat dibuka.')
        } else {
          setMessage('Akses kamera tidak tersedia. Masukkan kode secara manual.')
        }
      }
    }

    startCamera()
    return () => {
      active = false
      window.cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  function submitManual(event: React.FormEvent) {
    event.preventDefault()
    if (manual.trim()) onScan(manual.trim())
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section className="scanner-modal" role="dialog" aria-modal="true" aria-labelledby="scanner-title" onClick={(event) => event.stopPropagation()}>
        <header className="scanner-header">
          <div><span className="scanner-kicker">PEMINDAI QR</span><h2 id="scanner-title">{title}</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Tutup pemindai"><X size={20} /></button>
        </header>
        <div className="camera-view">
          <video ref={videoRef} muted playsInline />
          <div className="camera-guide"><i /></div>
          {!cameraReady && <div className="camera-placeholder"><CameraOff size={28} /><span>Mengakses kamera...</span></div>}
          <span className="camera-label"><Camera size={14} /> Arahkan QR ke dalam bingkai</span>
        </div>
        {message && <p className="scanner-message">{message}</p>}
        <div className="scanner-divider"><span>ATAU INPUT MANUAL</span></div>
        <form className="manual-form" onSubmit={submitManual}>
          <label className="manual-input"><Keyboard size={17} /><input autoFocus placeholder="Ketik / tempel isi QR di sini" value={manual} onChange={(event) => setManual(event.target.value)} /></label>
          <button className="primary-button" disabled={!manual.trim()}>Gunakan kode</button>
        </form>
      </section>
    </div>
  )
}
