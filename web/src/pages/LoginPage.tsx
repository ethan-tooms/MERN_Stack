import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { btnPrimary, btnSecondary, inputCls } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { DEMO_CREDENTIALS, USING_MOCK } from '../lib/api'
import { AuthLayout, Field, FormError } from './AuthLayout'

export function LoginPage() {
  const { login, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function signIn(e: string, p: string) {
    setError(null)
    setBusy(true)
    try {
      await login(e, p)
      navigate(from, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!username.trim() || !password) return setError('Enter your username and password.')
    signIn(username, password)
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to pick up where you left off on the course.">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {sessionExpired && !error && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
            Your session expired. Sign in again to continue — any round in progress is saved on this device.
          </p>
        )}
        <FormError message={error} />
        <Field label="Username" htmlFor="username">
          <input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={inputCls}
            placeholder="Your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <div className="relative">
            <input
              id="password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              className={`${inputCls} pr-12`}
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center text-ink-400 hover:text-ink-900"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </Field>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          Sign in
        </button>
      </form>

      {USING_MOCK && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs font-semibold tracking-wider text-ink-400 uppercase">
            <span className="h-px flex-1 bg-black/10" />
            or
            <span className="h-px flex-1 bg-black/10" />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => signIn(DEMO_CREDENTIALS.login, DEMO_CREDENTIALS.password)}
            className={`${btnSecondary} w-full py-3`}
          >
            Explore with a demo account
          </button>
        </>
      )}

      <p className="mt-8 text-center text-sm text-ink-500">
        New to PinPoint?{' '}
        <Link to="/register" className="font-semibold text-pine-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}
