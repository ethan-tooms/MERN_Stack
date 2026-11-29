import { Loader2, MailCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CodeInput } from '../components/CodeInput'
import { btnPrimary, inputCls } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api, DEMO_CODE, USING_MOCK } from '../lib/api'
import { AuthLayout, Field, FormError } from './AuthLayout'

const RESEND_WAIT = 30

/** Step two of sign-up: enter the 6-digit code from the email (POST /api/auth/verify-email). */
export function VerifyEmailPage() {
  const { verifyEmail } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const state = (useLocation().state as { email?: string; notice?: string } | null) ?? {}
  const [login, setLogin] = useState(params.get('login') ?? '')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(state.notice ?? null)
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [wait, setWait] = useState(state.email ? RESEND_WAIT : 0)
  const knownLogin = Boolean(params.get('login'))

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function submit(value = code) {
    if (!login.trim()) return setError('Enter your username.')
    if (value.length !== 6) return setError('Enter all 6 digits of the code.')
    setError(null)
    setBusy(true)
    try {
      await verifyEmail(login, value)
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    submit()
  }

  async function resend() {
    if (!login.trim()) return setError('Enter your username first.')
    setError(null)
    setSending(true)
    try {
      setNotice(await api.resendCode(login))
      setWait(RESEND_WAIT)
      setCode('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthLayout
      title="Check your email"
      subtitle={
        state.email
          ? `We sent a 6-digit code to ${state.email}. Enter it to finish creating your account.`
          : 'Enter the 6-digit code we emailed you to finish creating your account.'
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {notice && !error && (
          <p role="status" className="flex gap-2.5 rounded-md border border-line bg-mint-100 px-4 py-3 text-sm font-medium text-ink-700">
            <MailCheck className="mt-px size-4 shrink-0 text-pine-600" aria-hidden="true" />
            {notice}
          </p>
        )}
        <FormError message={error} />
        {!knownLogin && (
          <Field label="Username" htmlFor="v-login">
            <input
              id="v-login"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              className={inputCls}
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
          </Field>
        )}
        <Field label="Verification code" htmlFor="v-code" hint={USING_MOCK ? `Demo mode: the code is ${DEMO_CODE}.` : 'The code expires after a while. You can ask for a new one below.'}>
          <CodeInput
            id="v-code"
            value={code}
            invalid={Boolean(error)}
            disabled={busy}
            onChange={(v) => {
              setCode(v)
              if (v.length === 6) submit(v)
            }}
          />
        </Field>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Verify and sign in
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-500">
        <span>Didn't get it? Check spam, or</span>
        <button
          type="button"
          onClick={resend}
          disabled={sending || wait > 0}
          className="font-semibold text-pine-600 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-ink-500 disabled:no-underline"
        >
          {sending ? 'Sending…' : wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </button>
      </div>
      <p className="mt-8 text-center text-sm text-ink-500">
        Wrong account?{' '}
        <Link to="/login" className="font-semibold text-pine-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
