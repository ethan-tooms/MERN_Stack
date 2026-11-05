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
      <header className="sticky top-0 z-[1100] bg-pine-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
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
                  `rounded-full px-4 py-1.5 text-[15px] font-semibold transition-colors ${
                    isActive ? 'bg-white text-pine-900' : 'text-white/85 hover:bg-white/10 hover:text-white'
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
              className="grid size-9 place-items-center rounded-full bg-pine-500 text-sm font-bold text-white md:hidden"
              aria-label="Profile"
            >
              {initials(user.name)}
            </NavLink>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:pb-12">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-[1100] border-t border-black/5 bg-white/95 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
                  isActive ? 'text-pine-600' : 'text-ink-500'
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
