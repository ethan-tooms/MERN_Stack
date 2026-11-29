import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { mediaUrl } from '../lib/api'

/** Plays a swing video recorded in the phone app (files are served from /api/videos). */
export function VideoDialog({ src, title, onClose }: { src: string | null; title: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!src) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [src, onClose])

  if (!src) return null
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-pine-950/80 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md overflow-hidden rounded-lg border-[6px] border-pine-950 bg-board shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h2 className="font-board truncate text-xl font-black text-ink-900 uppercase">{title}</h2>
          <button
            ref={closeRef}
            onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-md text-ink-700 hover:bg-black/5"
            aria-label="Close video"
          >
            <X className="size-5" />
          </button>
        </div>
        {/* Swing clips are portrait phone recordings, about 10 seconds long. */}
        <video
          key={src}
          src={mediaUrl(src)}
          controls
          autoPlay
          playsInline
          preload="metadata"
          className="aspect-[9/16] max-h-[75vh] w-full bg-black object-contain"
        >
          Your browser can't play this video.
        </video>
      </div>
    </div>
  )
}
