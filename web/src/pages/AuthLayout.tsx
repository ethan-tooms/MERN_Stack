import type { ReactNode } from 'react'
import { Logo } from '../components/Logo'

const HERO =
  'https://images.unsplash.com/photo-1637345853431-2ad143458e7a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1400'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-pine-950 lg:block">
        <img
          src={HERO}
          alt="Red and white pin flag on a golf green"
          className="absolute inset-0 size-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-pine-950 via-pine-950/40 to-pine-950/10" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <Logo light />
          <div className="max-w-md">
            <p className="text-4xl leading-[1.1] font-extrabold tracking-tight text-white xl:text-5xl">
              Every stroke,
              <br />
              right on target.
            </p>
            <p className="mt-4 text-lg text-white/75">
              Find courses near you, keep score hole by hole, and watch your game improve round after round.
            </p>
            <div className="mt-8 flex gap-8 text-white">
              {[
                ['18', 'hole scorecards'],
                ['Live', 'course map'],
                ['Smart', 'progress stats'],
              ].map(([a, b]) => (
                <div key={b}>
                  <p className="text-2xl font-extrabold">{a}</p>
                  <p className="text-sm text-white/60">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      <div className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">{title}</h1>
          <p className="mt-2 text-ink-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  )
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink-900">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[13px] text-ink-500">{hint}</p>}
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
      {message}
    </p>
  )
}
