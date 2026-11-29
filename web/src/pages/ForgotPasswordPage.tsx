import { Eye, EyeOff, Loader2, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { CodeInput } from '../components/CodeInput'
import { btnPrimary, inputCls } from '../components/ui'
import { api, DEMO_CODE, USING_MOCK } from '../lib/api'
import { AuthLayout, Field, FormError } from './AuthLayout'

/**
 * Password reset in two steps:
 *  1. username → POST /api/auth/forgot-password emails a 6-digit code
 *  2. code + new password → POST /api/auth/reset-password, then back to sign in
 */
export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [step, setStep] = useState<'ask' | 'reset'>('ask')
  const [login, setLogin] = useState(params.get('login') ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function sendCode(e?: FormEvent) {
    e?.preventDefault()
    if (!login.trim()) return setError('Enter your username.')
    setError(null)
    setBusy(true)
    try {
      setNotice(await api.forgotPassword(login))
      setStep('reset')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function reset(e: FormEvent) {
    e.preventDefault()
    if (code.length !== 6) return setError('Enter all 6 digits of the code from the email.')
    if (password.length < 6) return setError('Your new password must be at least 6 characters.')
    if (password !== confirm) return setError('The passwords do not match.')
    setError(null)
    setBusy(true)
    try {
      const message = await api.resetPassword(login, code, password)
      navigate(`/login`, { replace: true, state: { notice: message, login: login.trim() } })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title={step === 'ask' ? 'Reset password' : 'Choose a new password'}
      subtitle={
        step === 'ask'
          ? "Enter your username and we'll email a 6-digit code to the address on your account."
          : 'Enter the code from the email, then pick a new password.'
      }
    >
      {step === 'ask' ? (
        <form onSubmit={sendCode} className="space-y-5" noValidate>
          <FormError message={error} />
          <Field label="Username" htmlFor="f-login">
            <input
              id="f-login"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              className={inputCls}
              placeholder="Your username"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
          </Field>
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Email me a code
          </button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-5" noValidate>
          {notice && !error && (
            <p role="status" className="flex gap-2.5 rounded-md border border-line bg-mint-100 px-4 py-3 text-sm font-medium text-ink-700">
              <MailCheck className="mt-px size-4 shrink-0 text-pine-600" aria-hidden="true" />
              {notice}
            </p>
          )}
          <FormError message={error} />
          <Field label="Reset code" htmlFor="f-code" hint={USING_MOCK ? `Demo mode: the code is ${DEMO_CODE}.` : undefined}>
            <CodeInput id="f-code" value={code} onChange={setCode} invalid={Boolean(error) && code.length !== 6} disabled={busy} />
          </Field>
          <Field label="New password" htmlFor="f-pass">
            <div className="relative">
              <input
                id="f-pass"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                className={`${inputCls} pr-12`}
                placeholder="6+ characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute inset-y-0 right-0 grid w-12 place-items-center text-ink-500 hover:text-ink-900"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </Field>
          <Field label="Confirm new password" htmlFor="f-confirm">
            <input
              id="f-confirm"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              className={inputCls}
              placeholder="Repeat password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Update password
          </button>
          <button
            type="button"
            onClick={() => sendCode()}
            disabled={busy}
            className="block w-full text-center text-sm font-semibold text-pine-600 underline-offset-2 hover:underline disabled:text-ink-500"
          >
            Send a new code
          </button>
        </form>
      )}
      <p className="mt-8 text-center text-sm text-ink-500">
        Remembered it?{' '}
        <Link to="/login" className="font-semibold text-pine-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
