import { ArrowLeft, ArrowRight, Check, Loader2, Minus, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Scorecard } from '../components/Scorecard'
import { ScoreLegend } from '../components/ScoreMark'
import { Card, Eyebrow, btnPrimary, btnSecondary } from '../components/ui'
import { useCourse, useCourses } from '../hooks/useData'
import { clearActiveRound, getActiveRound, saveActiveRound } from '../lib/activeRound'
import { api, randomHoleScore, USING_MOCK } from '../lib/api'
import { formatToPar, scoreType } from '../lib/stats'
import type { ActiveRound, Course, HoleScore } from '../types'

const TYPE_LABEL = { eagle: 'Eagle or better', birdie: 'Birdie', par: 'Par', bogey: 'Bogey', double: 'Double bogey +' }

function newRound(course: Course): ActiveRound {
  const scores: (HoleScore | null)[] = course.holes.map(() => null)
  scores[0] = { strokes: course.holes[0].par, putts: 2 }
  return { courseId: course.id, startedAt: new Date().toISOString(), current: 0, scores }
}

function Stepper({ label, value, onChange, min }: { label: string; value: number; onChange: (v: number) => void; min: number }) {
  const btn =
    'grid size-12 place-items-center rounded-md border border-line bg-tile text-pine-900 shadow-[0_2px_0_rgba(0,0,0,0.15)] transition hover:bg-mint-100 active:translate-y-px active:shadow-none disabled:opacity-30 sm:size-14'
  return (
    <div className="rounded-md border border-line bg-tile p-3.5 sm:p-4">
      <p className="font-board text-[13px] font-extrabold tracking-[0.12em] text-ink-500 uppercase">{label}</p>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Decrease ${label}`}>
          <Minus className="size-5" />
        </button>
        <span className="font-tile grid h-16 min-w-14 place-items-center rounded-[3px] bg-mint-50 px-2 text-[46px] text-ink-900 shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.12),0_1px_0_rgba(0,0,0,0.2)]">{value}</span>
        <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= 15} aria-label={`Increase ${label}`}>
          <Plus className="size-5" />
        </button>
      </div>
    </div>
  )
}

export function RoundPage() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const { courses } = useCourses()
  const { course, loading } = useCourse(courseId)
  const [round, setRound] = useState<ActiveRound | null>(null)
  const [conflict, setConflict] = useState<ActiveRound | null>(null)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = useCallback((r: ActiveRound) => {
    saveActiveRound(r)
    setRound(r)
  }, [])

  useEffect(() => {
    if (!course) return
    const existing = getActiveRound()
    if (existing?.courseId === course.id) setRound(existing)
    else if (existing) setConflict(existing)
    else update(newRound(course))
  }, [course, update])

  if (loading) return null
  if (!course) {
    return (
      <Card className="text-center">
        <p className="font-semibold text-ink-900">Course not found.</p>
        <Link to="/" className="mt-3 inline-block font-semibold text-pine-600 hover:underline">
          Back to courses
        </Link>
      </Card>
    )
  }

  if (conflict) {
    const other = courses.find((c) => c.id === conflict.courseId)
    return (
      <Card className="mx-auto max-w-lg text-center">
        <Eyebrow>Round already in progress</Eyebrow>
        <h1 className="mt-2 font-board text-3xl leading-none font-black text-ink-900 uppercase">You're mid-round at {other?.name ?? 'another course'}</h1>
        <p className="mt-2 text-ink-500">Resume that round, or discard it and start fresh at {course.name}.</p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link to={`/play/${conflict.courseId}`} className={btnPrimary}>
            Resume round
          </Link>
          <button
            className={btnSecondary}
            onClick={() => {
              clearActiveRound()
              setConflict(null)
              update(newRound(course))
            }}
          >
            Discard & start here
          </button>
        </div>
      </Card>
    )
  }

  if (!round) return null

  const hole = course.holes[round.current]
  const score = round.scores[round.current] ?? { strokes: hole.par, putts: 2 }
  const scored = round.scores.map((s, i) => (s ? i : -1)).filter((i) => i >= 0)
  const strokes = scored.reduce((s, i) => s + round.scores[i]!.strokes, 0)
  const toPar = strokes - scored.reduce((s, i) => s + course.holes[i].par, 0)
  const isLast = round.current === course.holes.length - 1
  const unscored = round.scores.findIndex((s) => !s)

  function goTo(i: number) {
    const scores = [...round!.scores]
    if (!scores[i]) scores[i] = { strokes: course!.holes[i].par, putts: 2 }
    update({ ...round!, current: i, scores })
  }

  function setScore(patch: Partial<HoleScore>) {
    const next = { ...score, ...patch }
    next.strokes = Math.max(1, next.strokes)
    next.putts = Math.max(0, Math.min(next.putts, next.strokes))
    const scores = [...round!.scores]
    scores[round!.current] = next
    update({ ...round!, scores })
  }

  function fillRandom() {
    const scores = round!.scores.map((s, i) => s ?? randomHoleScore(course!.holes[i].par, 0.45))
    update({ ...round!, scores, current: course!.holes.length - 1 })
  }

  async function finish() {
    if (unscored >= 0) return goTo(unscored)
    setSaving(true)
    setError(null)
    try {
      const saved = await api.createRound(course!, round!.scores as HoleScore[], round!.startedAt)
      clearActiveRound()
      navigate(`/rounds/${saved.id}?new=1`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  const type = scoreType(score.strokes, hole.par)

  return (
    <>
      <Card className="mx-auto max-w-4xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Eyebrow>Round in progress</Eyebrow>
            <h1 className="mt-1 font-board sm:truncate text-3xl leading-none font-black text-ink-900 uppercase">{course.name}</h1>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-board text-[13px] font-extrabold tracking-[0.12em] text-ink-500 uppercase">Total</p>
            <p className={`font-tile text-5xl leading-none ${toPar > 0 ? 'text-ink-900' : toPar < 0 ? 'text-flag' : 'text-pine-600'}`}>
              {formatToPar(toPar)}
            </p>
            <p className="mt-1 text-sm text-ink-500">
              {strokes} strokes · thru {scored.length}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-md bg-mint-100 p-4 ring-1 ring-line sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-x-4">
              <h2 className="font-board text-3xl leading-none font-black text-ink-900 uppercase">Hole {hole.number}</h2>
              <span className="text-ink-700">Par {hole.par}</span>
              {hole.yards != null && <span className="text-ink-700">{hole.yards} yds</span>}
              {hole.handicap != null && <span className="text-ink-700">HCP {hole.handicap}</span>}
            </div>
            <span className="font-board text-[15px] font-extrabold tracking-[0.08em] uppercase text-pine-600">{TYPE_LABEL[type]}</span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Stepper label="Strokes" value={score.strokes} min={1} onChange={(v) => setScore({ strokes: v })} />
            <Stepper label="Putts" value={score.putts} min={0} onChange={(v) => setScore({ putts: v })} />
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <button className={btnSecondary} disabled={round.current === 0} onClick={() => goTo(round.current - 1)}>
              <ArrowLeft className="size-4" /> Prev
            </button>
            {isLast ? (
              <button className={btnPrimary} onClick={finish} disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                {unscored >= 0 ? `Score hole ${unscored + 1}` : 'Finish round'}
              </button>
            ) : (
              <button className={btnPrimary} onClick={() => goTo(round.current + 1)}>
                Next hole <ArrowRight className="size-4" />
              </button>
            )}
          </div>
          {error && <p className="mt-3 text-sm font-medium text-flag">{error}</p>}
          {USING_MOCK && unscored >= 0 && (
            <p className="mt-4 text-sm text-ink-500">
              Preview shortcut:{' '}
              <button onClick={fillRandom} className="font-semibold text-pine-600 underline underline-offset-2">
                fill the remaining holes with random scores
              </button>
            </p>
          )}
        </div>

        <div className="mt-6">
          <Scorecard
            pars={course.holes.map((h) => h.par)}
            scores={round.scores}
            current={round.current}
            onSelectHole={goTo}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <ScoreLegend />
          <button onClick={() => setConfirmQuit(true)} className="font-board font-extrabold tracking-[0.06em] text-flag uppercase hover:underline">
            Quit round
          </button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmQuit}
        title="Quit this round?"
        body="Your scores for this round will be discarded. This can't be undone."
        confirmLabel="Quit round"
        cancelLabel="Keep playing"
        danger
        onCancel={() => setConfirmQuit(false)}
        onConfirm={() => {
          clearActiveRound()
          navigate('/')
        }}
      />
    </>
  )
}
