import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-board p-5 shadow-[0_2px_0_rgba(0,0,0,0.18)] sm:p-6 ${className}`}>
      {children}
    </section>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-board text-[13px] font-extrabold tracking-[0.14em] text-pine-600 uppercase">{children}</p>
}

/** Page title set directly on the green ground. */
export function PageTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h1 className={`font-board text-4xl leading-none font-black tracking-[-0.01em] text-cream uppercase sm:text-5xl ${className}`}>
      {children}
    </h1>
  )
}

const NARROW = /[.,%/:\s]/

/**
 * A value set as white slotted scoreboard tiles, one tile per character.
 * Long values (over 6 characters) fall back to large condensed figures so they never overflow.
 */
export function Tiles({ value, size = 'md', className = '' }: { value: ReactNode; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const text = typeof value === 'number' || typeof value === 'string' ? String(value) : null
  const dims = {
    sm: 'h-9 min-w-[1.6rem] text-[26px]',
    md: 'h-12 min-w-[2.15rem] text-[36px]',
    lg: 'h-16 min-w-[2.9rem] text-[50px]',
  }[size]
  if (text === null || text.length > 6) {
    return <span className={`font-tile leading-none ${size === 'sm' ? 'text-[26px]' : 'text-[34px]'} ${className}`}>{value}</span>
  }
  return (
    <span role="img" className={`inline-flex items-stretch gap-[3px] ${className}`} aria-label={text}>
    {[...text].map((ch, i) =>
        NARROW.test(ch) ? (
          <span key={i} aria-hidden="true" className={`font-tile grid place-items-end px-0.5 pb-1 leading-none ${dims} !min-w-0`}>
            {ch}
          </span>
        ) : (
          <span
            key={i}
            aria-hidden="true"
            style={{ animationDelay: `${i * 70}ms` }}
            className={`tile-flip font-tile relative grid place-items-center rounded-[3px] bg-tile px-1 leading-none text-ink-900 shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.14),0_1px_0_rgba(0,0,0,0.25)] after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-black/10 ${dims} ${
              ch === '-' || ch === '−' ? '!text-flag' : ''
            }`}
          >
            {ch}
          </span>
        ),
      )}
    </span>
  )
}

export function StatTile({
  label,
  value,
  sub,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
}) {
  return (
    <div className="min-w-0 rounded-md bg-pine-800 px-4 py-3.5 text-cream">
      <p className="font-board truncate text-[12px] font-extrabold tracking-[0.12em] text-cream/75 uppercase">{label}</p>
      <div className="mt-2">
        <Tiles value={value} size="sm" />
      </div>
      {sub && <p className="mt-2 truncate text-[13px] text-cream/75">{sub}</p>}
    </div>
  )
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-md border-2 border-dashed border-line bg-mint-50 px-6 py-10 text-center">
      <p className="font-board text-xl font-extrabold text-ink-900 uppercase">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export const btnPrimary =
  'font-board inline-flex items-center justify-center gap-2 rounded-md bg-pine-900 px-5 py-2.5 text-[16px] font-extrabold tracking-[0.04em] text-cream uppercase shadow-[0_2px_0_rgba(0,0,0,0.3)] transition hover:bg-pine-950 active:translate-y-px active:shadow-none disabled:cursor-not-allowed disabled:opacity-50'
export const btnSecondary =
  'font-board inline-flex items-center justify-center gap-2 rounded-md border border-line bg-tile px-5 py-2.5 text-[16px] font-extrabold tracking-[0.04em] text-ink-900 uppercase transition hover:bg-mint-100 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40'
export const inputCls =
  'w-full rounded-md border border-line bg-tile px-4 py-3 text-[15px] text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-pine-600 focus:ring-4 focus:ring-pine-600/15'
