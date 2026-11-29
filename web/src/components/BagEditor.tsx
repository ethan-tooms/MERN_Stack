import { Check, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { CLUBS, DEFAULT_BAG, MAX_BAG } from '../types'
import { Card, btnPrimary } from './ui'

/**
 * "My bag": the clubs the phone app offers when logging a shot (PATCH /api/users/me { bag }).
 * Same rules as the phone: 1 to 14 clubs, kept in the standard order.
 */
export function BagEditor() {
  const { user, updateUser } = useAuth()
  const saved = user?.bag?.length ? user.bag : DEFAULT_BAG
  const [bag, setBag] = useState<string[]>(saved)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const dirty = bag.join() !== saved.join()

  function toggle(club: string) {
    setMessage(null)
    if (bag.includes(club)) {
      if (bag.length === 1) return setMessage('Keep at least one club in your bag.')
      setBag(bag.filter((c) => c !== club))
    } else {
      if (bag.length >= MAX_BAG) return setMessage(`A bag holds ${MAX_BAG} clubs at most. Take one out first.`)
      setBag(CLUBS.filter((c) => c === club || bag.includes(c)))
    }
  }

  async function save() {
    setStatus('saving')
    setMessage(null)
    try {
      await updateUser({ bag })
      setStatus('saved')
      setTimeout(() => setStatus('idle'), 1800)
    } catch (e) {
      setMessage((e as Error).message)
      setStatus('idle')
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-board text-[22px] font-black text-ink-900 uppercase">My bag</h2>
        <p className="font-tile text-[18px] text-ink-700" aria-live="polite">
          {bag.length} / {MAX_BAG} clubs
        </p>
      </div>
      <p className="mt-1 text-sm text-ink-500">Tap a club to add or remove it. The PinPoint phone app shows these clubs when you log a shot.</p>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6" role="group" aria-label="Clubs in your bag">
        {CLUBS.map((club) => {
          const on = bag.includes(club)
          return (
            <button
              key={club}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(club)}
              className={`font-tile h-12 rounded-[4px] text-[20px] transition active:translate-y-px ${
                on
                  ? 'bg-pine-900 text-cream shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.3)]'
                  : 'bg-tile text-ink-500 ring-1 ring-line hover:bg-mint-100 hover:text-ink-900'
              }`}
            >
              {club}
            </button>
          )
        })}
      </div>
      {message && (
        <p role="alert" className="mt-3 text-sm font-semibold text-flag-700">
          {message}
        </p>
      )}
      <div className="mt-5 flex justify-end">
        <button type="button" className={btnPrimary} disabled={!dirty || status === 'saving'} onClick={save}>
          {status === 'saving' && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {status === 'saved' && <Check className="size-4" aria-hidden="true" />}
          {status === 'saved' ? 'Bag saved' : 'Save bag'}
        </button>
      </div>
    </Card>
  )
}
