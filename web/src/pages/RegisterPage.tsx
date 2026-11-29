import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { btnPrimary, inputCls } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { AuthLayout, Field, FormError } from './AuthLayout'

const EMPTY = { firstName: '', lastName: '', login: '', email: '', password: '', confirm: '' }

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!form.firstName.trim() || !form.lastName.trim()) return setError('Please enter your first and last name.')
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(form.login.trim()))
      return setError('Username must be 3–30 characters: letters, numbers, dots, dashes or underscores.')
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Please enter a valid email address.')
    if (form.password.length < 6) return setError('Password must be at least 6 characters.')
    if (form.password !== form.confirm) return setError('Passwords do not match.')
    setError(null)
    setBusy(true)
    try {
      const { confirm: _c, ...input } = form
      const result = await register({ ...input, firstName: input.firstName.trim(), lastName: input.lastName.trim() })
      if (result.needsVerification) {
        navigate(`/verify-email?login=${encodeURIComponent(result.login)}`, {
          replace: true,
          state: { email: result.email, notice: result.message },
        })
      } else {
        navigate('/', { replace: true })
      }
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start tracking rounds and see how your game grows.">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <FormError message={error} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName">
            <input id="firstName" autoComplete="given-name" className={inputCls} placeholder="Jordan" value={form.firstName} onChange={set('firstName')} />
          </Field>
          <Field label="Last name" htmlFor="lastName">
            <input id="lastName" autoComplete="family-name" className={inputCls} placeholder="Rivera" value={form.lastName} onChange={set('lastName')} />
          </Field>
        </div>
        <Field label="Username" htmlFor="login" hint="You'll use this to sign in.">
          <input
            id="login"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={inputCls}
            placeholder="jrivera"
            value={form.login}
            onChange={set('login')}
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" autoComplete="email" className={inputCls} placeholder="you@example.com" value={form.email} onChange={set('email')} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Password" htmlFor="password">
            <input id="password" type="password" autoComplete="new-password" className={inputCls} placeholder="6+ characters" value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Confirm" htmlFor="confirm">
            <input id="confirm" type="password" autoComplete="new-password" className={inputCls} placeholder="Repeat password" value={form.confirm} onChange={set('confirm')} />
          </Field>
        </div>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          Create account
        </button>
      </form>
      <p className="mt-8 text-center text-sm text-ink-500">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-pine-600 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
