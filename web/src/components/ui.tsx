import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(16,40,28,0.04)] sm:p-6 ${className}`}>
      {children}
    </section>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-bold tracking-[0.12em] text-pine-600 uppercase">{children}</p>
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
    <div className="rounded-xl border border-mint-200 bg-mint-50 px-4 py-3.5">
      <p className="text-[11px] font-semibold tracking-[0.1em] text-ink-500 uppercase">{label}</p>
      <p className="mt-0.5 text-3xl font-extrabold tracking-tight text-pine-600 tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 truncate text-[13px] text-ink-500">{sub}</p>}
    </div>
  )
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-mint-200 bg-mint-50/60 px-6 py-10 text-center">
      <p className="font-semibold text-ink-900">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-pine-600 px-5 py-2.5 text-[15px] font-bold text-white transition hover:bg-pine-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50'
export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-full border border-black/10 bg-white px-5 py-2.5 text-[15px] font-semibold text-ink-900 transition hover:bg-mint-50 disabled:cursor-not-allowed disabled:opacity-40'
export const inputCls =
  'w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-[15px] text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-pine-500 focus:ring-4 focus:ring-pine-500/15'
