import { BadgeCheck, Check, Loader2, LogOut, MailWarning } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { initials } from '../components/AppLayout'
import { BagEditor } from '../components/BagEditor'
import { Card, StatTile, btnPrimary, btnSecondary, inputCls } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useCourses, useRounds } from '../hooks/useData'
import { API_LABEL, isRemote, USING_MOCK } from '../lib/api'
import { formatDate, roundTotal, summarize } from '../lib/stats'
import { Field, FormError } from './AuthLayout'

/** "(407) 555-0100", the format the backend saves (same as the phone app). */
export function formatPhone(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 10)
  if (!d) return ''
  if (d.length <= 3) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

export function ProfilePage() {
  const { user, updateUser, logout } = useAuth()
  const navigate = useNavigate()
  const { courses } = useCourses()
  const { rounds } = useRounds()
  const [firstName, setFirstName] = useState(user!.firstName)
  const [lastName, setLastName] = useState(user!.lastName)
  const [email, setEmail] = useState(user!.email)
  const [phone, setPhone] = useState(user!.phone ?? '')
  const [home, setHome] = useState(user!.homeCourseId ?? '')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)
  const s = summarize(rounds, courses)
  const dirty =
    firstName !== user!.firstName ||
    lastName !== user!.lastName ||
    email !== user!.email ||
    phone !== (user!.phone ?? '') ||
    home !== (user!.homeCourseId ?? '')

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!firstName.trim() || !lastName.trim()) return setError('First and last name are required.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email.')
    if (phone && phone.replace(/\D/g, '').length !== 10) return setError('Enter a 10-digit phone number, or leave it empty.')
    setError(null)
    setStatus('saving')
    try {
      await updateUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        ...(phone !== (user!.phone ?? '') && { phone }),
        homeCourseId: home || undefined,
      })
      setStatus('saved')
      setTimeout(() => setStatus('idle'), 1800)
    } catch (err) {
      setError((err as Error).message)
      setStatus('idle')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <div className="font-tile grid size-20 shrink-0 place-items-center rounded-md bg-tile text-[38px] text-pine-900 shadow-[inset_0_-3px_0_rgba(0,0,0,0.12),0_2px_0_rgba(0,0,0,0.2)] ring-1 ring-line">
          {initials(user!.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-board text-3xl leading-none font-black text-ink-900 uppercase">{user!.name}</h1>
          <p className="text-ink-500">
            @{user!.login}
            {user!.email && <> · {user!.email}</>}
          </p>
          <p className="mt-1 text-sm">
            {user!.emailVerified === false ? (
              <span className="inline-flex items-center gap-1 font-semibold text-flag-700">
                <MailWarning className="size-4" aria-hidden="true" /> Email not verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-pine-600">
                <BadgeCheck className="size-4" aria-hidden="true" /> Email verified
              </span>
            )}
          </p>
          {user!.createdAt && (
            <p className="mt-1 text-sm text-ink-400">Member since {formatDate(user!.createdAt, { month: 'long', year: 'numeric' })}</p>
          )}
        </div>
        <button
          onClick={() => {
            logout()
            navigate('/login')
          }}
          className={btnSecondary}
        >
          <LogOut className="size-4" /> Sign out
        </button>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Handicap" value={s.handicap !== null ? s.handicap.toFixed(1) : '–'} />
        <StatTile label="Rounds" value={s.count} />
        <StatTile label="Best" value={s.best ? roundTotal(s.best) : '–'} />
      </div>

      <Card>
        <h2 className="font-board text-[22px] font-black text-ink-900 uppercase">Account details</h2>
        <form onSubmit={onSave} className="mt-5 space-y-5" noValidate>
          <FormError message={error} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" htmlFor="p-first">
              <input id="p-first" className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </Field>
            <Field label="Last name" htmlFor="p-last">
              <input id="p-last" className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </Field>
            <Field label="Username" htmlFor="p-login" hint="Usernames can't be changed.">
              <input id="p-login" className={`${inputCls} !bg-mint-100 text-ink-500`} value={user!.login} readOnly />
            </Field>
            <Field label="Email" htmlFor="p-email">
              <input id="p-email" type="email" autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Phone" htmlFor="p-phone" hint="Optional. 10 digits.">
              <input
                id="p-phone"
                type="tel"
                autoComplete="tel-national"
                inputMode="tel"
                className={inputCls}
                placeholder="(407) 555-0100"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
              />
            </Field>
          </div>
          <Field label="Home course" htmlFor="p-home" hint="Used to personalize your dashboard.">
            <select id="p-home" className={inputCls} value={home} onChange={(e) => setHome(e.target.value)}>
              <option value="">No home course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.city}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end">
            <button type="submit" className={btnPrimary} disabled={!dirty || status === 'saving'}>
              {status === 'saving' && <Loader2 className="size-4 animate-spin" />}
              {status === 'saved' && <Check className="size-4" />}
              {status === 'saved' ? 'Saved' : 'Save changes'}
            </button>
          </div>
        </form>
      </Card>

      <BagEditor />

      <p className="text-center text-xs text-cream/60">
        Server: {API_LABEL}
        {!USING_MOCK && (
          <>
            {' '}
            · courses {isRemote('courses') ? 'from server' : 'local'} · rounds {isRemote('rounds') ? 'from server' : 'local'}
          </>
        )}
      </p>
    </div>
  )
}
