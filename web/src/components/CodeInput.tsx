import { useRef } from 'react'

/**
 * Six-digit code entry drawn as scoreboard tiles. It's one real <input> (so paste,
 * autofill from the email app and screen readers all work) laid over six tiles.
 */
export function CodeInput({
  id,
  value,
  onChange,
  disabled,
  invalid,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  invalid?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const digits = value.padEnd(6, ' ').slice(0, 6).split('')
  const active = Math.min(value.length, 5)
  return (
    <div className="group relative" onClick={() => ref.current?.focus()}>
      <div className="flex gap-2" aria-hidden="true">
        {digits.map((d, i) => (
          <span
            key={i}
            className={`font-tile relative grid h-16 flex-1 place-items-center rounded-[4px] bg-tile text-[40px] leading-none text-ink-900 shadow-[inset_0_-3px_0_rgba(0,0,0,0.12),0_1px_0_rgba(0,0,0,0.25)] ring-1 transition after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-black/10 ${
              invalid ? 'ring-flag' : 'ring-line'
            } ${i === active ? 'group-focus-within:ring-2 group-focus-within:ring-pine-600' : ''}`}
          >
            {d.trim()}
          </span>
        ))}
      </div>
      <input
        ref={ref}
        id={id}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="absolute inset-0 size-full cursor-text rounded-[4px] bg-transparent text-transparent caret-transparent opacity-100 outline-none selection:bg-transparent"
      />
    </div>
  )
}
