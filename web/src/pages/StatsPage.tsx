import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { ScoreMark } from '../components/ScoreMark'
import { TrendChart } from '../components/TrendChart'
import { Card, EmptyState, Eyebrow, StatTile, btnPrimary } from '../components/ui'
import { useCourses, useRounds } from '../hooks/useData'
import { formatDate, formatToPar, roundPutts, roundToPar, roundTotal, summarize, type ScoreType } from '../lib/stats'

const DIST: { key: ScoreType; label: string; color: string; sample: [number, number] }[] = [
  { key: 'eagle', label: 'Eagle or better', color: 'bg-amber-500', sample: [3, 5] },
  { key: 'birdie', label: 'Birdie', color: 'bg-red-500', sample: [3, 4] },
  { key: 'par', label: 'Par', color: 'bg-pine-500', sample: [4, 4] },
  { key: 'bogey', label: 'Bogey', color: 'bg-blue-400', sample: [5, 4] },
  { key: 'double', label: 'Double+', color: 'bg-blue-700', sample: [6, 4] },
]

export function StatsPage() {
  const { rounds, loading } = useRounds()
  const { courses } = useCourses()
  if (loading) return null
  const s = summarize(rounds, courses)

  if (!s.count) {
    return (
      <Card>
        <h1 className="mb-6 text-3xl font-extrabold tracking-tight text-ink-900">Your stats</h1>
        <EmptyState
          title="Nothing to analyze yet"
          body="Finish a round and PinPoint will break down your scoring, putting, and trends."
          action={
            <Link to="/" className={btnPrimary}>
              Find a course
            </Link>
          }
        />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Progress tracking</Eyebrow>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-900">Your stats</h1>
        </div>
        {s.handicap !== null && (
          <div className="rounded-2xl bg-pine-900 px-5 py-3 text-white">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-white/60 uppercase">Est. handicap</p>
            <p className="text-3xl font-extrabold tabular-nums">{s.handicap.toFixed(1)}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Rounds" value={s.count} sub={`${s.holesPlayed} holes played`} />
        <StatTile label="Avg score" value={s.avgScore.toFixed(1)} sub={`${formatToPar(Math.round(s.avgToPar * 10) / 10)} to par`} />
        <StatTile label="Best round" value={s.best ? roundTotal(s.best) : '–'} sub={s.best?.courseName} />
        <StatTile label="Putts / round" value={s.avgPutts.toFixed(1)} sub={`${(s.avgPutts / (s.holesPlayed / s.count)).toFixed(2)} per hole`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold text-ink-900">Score to par</h2>
            {s.trend !== null && (
              <span className={`text-sm font-semibold ${s.trend >= 0 ? 'text-pine-600' : 'text-red-600'}`}>
                {s.trend >= 0 ? '▼' : '▲'} {Math.abs(s.trend).toFixed(1)} vs. previous 3
              </span>
            )}
          </div>
          <div className="mt-4">
            <TrendChart rounds={rounds} />
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-ink-900">Scoring breakdown</h2>
          <ul className="mt-4 space-y-3.5">
            {DIST.map((d) => {
              const n = s.distribution[d.key]
              const pct = (n / s.holesPlayed) * 100
              return (
                <li key={d.key} className="flex items-center gap-3">
                  <ScoreMark strokes={d.sample[0]} par={d.sample[1]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-ink-900">{d.label}</span>
                      <span className="text-ink-500 tabular-nums">
                        {n} · {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/[0.06]">
                      <div className={`h-full rounded-full ${d.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="text-lg font-bold text-ink-900">Average by hole type</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {([3, 4, 5] as const).map((p) => {
              const a = s.parAverages[p]
              return (
                <div key={p} className="rounded-xl bg-mint-50 p-4 text-center">
                  <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Par {p}s</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink-900 tabular-nums">{a ? a.toFixed(2) : '–'}</p>
                  {a > 0 && <p className="text-sm font-semibold text-pine-600">+{(a - p).toFixed(2)}</p>}
                </div>
              )
            })}
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-bold text-ink-900">Putting</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              ['Per round', s.avgPutts.toFixed(1)],
              ['1-putts', s.onePuttsPerRound.toFixed(1)],
              ['3-putts', s.threePuttsPerRound.toFixed(1)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-mint-50 p-4 text-center">
                <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">{l}</p>
                <p className="mt-1 text-2xl font-extrabold text-ink-900 tabular-nums">{v}</p>
                <p className="text-sm text-ink-500">per round</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="text-lg font-bold text-ink-900">Round history</h2>
        <ul className="mt-3 divide-y divide-black/[0.06]">
          {s.sorted.map((r) => (
            <li key={r.id}>
              <Link to={`/rounds/${r.id}`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-mint-50">
                <div className="w-14 shrink-0 text-center">
                  <p className="text-xs font-semibold text-ink-500 uppercase">{formatDate(r.date, { month: 'short' })}</p>
                  <p className="text-xl font-extrabold text-ink-900">{formatDate(r.date, { day: 'numeric' })}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-900">{r.courseName}</p>
                  <p className="text-sm text-ink-500">{roundPutts(r)} putts</p>
                </div>
                <p className="text-right tabular-nums">
                  <span className="text-lg font-bold text-ink-900">{roundTotal(r)}</span>{' '}
                  <span className="text-sm text-ink-500">({formatToPar(roundToPar(r))})</span>
                </p>
                <ChevronRight className="size-4 text-ink-400" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
