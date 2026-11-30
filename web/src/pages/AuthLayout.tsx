import type { ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { Tiles } from '../components/ui'

// Served by Unsplash's CDN in WebP/AVIF at the width the panel needs.
const HERO = 'https://images.unsplash.com/photo-1637345853431-2ad143458e7a?crop=entropy&fit=crop&auto=format&q=70'
const heroSrc = (w: number, h: number) => `${HERO}&w=${w}&h=${h}`

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-pine-950 lg:block">
        {/* <picture> with a desktop-only source: phones (where this panel is hidden) download nothing. */}
        <picture>
          <source
            media="(min-width: 1024px)"
            srcSet={`${heroSrc(760, 900)} 760w, ${heroSrc(1100, 1300)} 1100w`}
            sizes="52vw"
          />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
            alt="Red and white pin flag on a golf green"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 size-full object-cover opacity-70"
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-t from-pine-950 via-pine-950/50 to-pine-950/10" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <Logo light />
          <div className="max-w-lg">
            <p className="font-board text-6xl leading-[0.92] font-black text-cream uppercase xl:text-7xl">
              Every stroke,
              <br />
              on the board.
            </p>
            <p className="mt-5 max-w-md text-lg text-cream/80">
              Find courses near you, keep score hole by hole, and watch your game improve round after round.
            </p>
            <div className="mt-8 flex gap-8 text-cream">
              {[
                ['18', 'hole scorecards'],
                ['Live', 'course map'],
                ['Smart', 'progress stats'],
              ].map(([a, b]) => (
                <div key={b}>
                  {a === '18' ? <Tiles value={a} size="sm" /> : <p className="font-tile text-[30px] leading-9">{a}</p>}
                  <p className="mt-1.5 text-sm text-cream/70">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      <main className="flex flex-col bg-board px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="font-board text-5xl leading-none font-black text-ink-900 uppercase">{title}</h1>
          <p className="mt-3 text-ink-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="font-board mb-1.5 block text-[14px] font-extrabold tracking-[0.08em] text-ink-900 uppercase">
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
    <p role="alert" className="rounded-md border border-flag/30 bg-flag/10 px-4 py-3 text-sm font-semibold text-flag-700">
      {message}
    </p>
  )
}
