import { useEffect } from 'react'

interface Props {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel = 'Cancel', danger, onConfirm, onCancel }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-pine-950/60 p-4" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-lg border-[6px] border-pine-950 bg-board p-6 shadow-[0_20px_50px_rgba(0,0,0,0.4)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-board text-2xl font-black text-ink-900 uppercase">{title}</h2>
        <p className="mt-2 text-[15px] text-ink-500">{body}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onCancel} className="font-board rounded-md px-4 py-2 font-extrabold tracking-[0.04em] text-ink-700 uppercase hover:bg-black/5">
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`font-board rounded-md px-4 py-2 font-extrabold tracking-[0.04em] uppercase ${
              danger ? 'bg-flag text-white hover:bg-flag-700' : 'bg-pine-900 text-cream hover:bg-pine-950'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
