import { BarChart3, Flag, Map, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { Logo } from './Logo'

const NAV = [
  { to: '/', label: 'Play', icon: Flag, end: true },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/courses', label: 'Courses', icon: Map },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

export function AppLayout() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-[1100] border-b border-white/10 bg-pine-900/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-[72px] sm:px-6">
          <NavLink to="/" aria-label="PinPoint home">
            <Logo light />
          </NavLink>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `font-board rounded-md px-4 py-2 text-[15px] font-extrabold tracking-[0.12em] uppercase transition-colors ${
                    isActive ? 'bg-cream text-pine-900' : 'text-cream/75 hover:bg-white/10 hover:text-cream'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          {user && (
            <NavLink
              to="/profile"
              className="font-board grid size-10 place-items-center rounded-full border-2 border-cream bg-pine-800 text-[15px] font-extrabold text-cream"
              aria-label={`${initials(user.name)}, your profile`}
            >
              {initials(user.name)}
            </NavLink>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-7 pb-28 sm:px-6 md:pb-14">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-[1100] border-t border-white/10 bg-pine-950/95 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `font-board flex h-14 flex-col items-center justify-center gap-1 rounded-md text-[12px] leading-none font-extrabold tracking-[0.1em] uppercase ${
                  isActive ? 'bg-cream text-pine-900' : 'text-cream/70'
                }`
              }
            >
              <Icon className="size-5" strokeWidth={2.2} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
