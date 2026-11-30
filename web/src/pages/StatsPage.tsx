import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ClubStatsCard, SwingLibrary } from '../components/ClubsAndSwings'
import { Leaderboard } from '../components/Leaderboard'
import { ScoreMark } from '../components/ScoreMark'
import { TrendChart } from '../components/TrendChart'
import { Card, EmptyState, PageTitle, StatTile, Tiles, btnPrimary } from '../components/ui'
import { useCourses, useRounds } from '../hooks/useData'
import {
  formatDate,
  formatToPar,
  girPercent,
  RANGES,
  roundPutts,
  roundsInRange,
  roundToPar,
  roundTotal,
  summarize,
  type Range,
  type ScoreType,
} from '../lib/stats'

const RANGE_KEY = 'pinpoint.statsRange'
const savedRange = (): Range => {
  try {
    const v = localStorage.getItem(RANGE_KEY)
    return (RANGES as readonly string[]).includes(v ?? '') ? (v as Range) : 'Last 20 rounds'
  } catch {
    return 'Last 20 rounds'
  }
}

const DIST: { key: ScoreType; label: string; color: string; sample: [number, number] }[] = [
  { key: 'eagle', label: 'Eagle or better', color: 'bg-flag-700', sample: [3, 5] },
  { key: 'birdie', label: 'Birdie', color: 'bg-flag', sample: [3, 4] },
  { key: 'par', label: 'Par', color: 'bg-pine-600', sample: [4, 4] },
  { key: 'bogey', label: 'Bogey', color: 'bg-ink-500', sample: [5, 4] },
  { key: 'double', label: 'Double+', color: 'bg-ink-900', sample: [6, 4] },
]

const sectionTitle = 'font-board text-[22px] font-black tracking-[0.02em] text-ink-900 uppercase'

export function StatsPage() {
  const { rounds, loading } = useRounds()
  const { courses } = useCourses()
  const [range, setRangeState] = useState<Range>(savedRange)
  if (loading) return null
  const setRange = (r: Range) => {
    setRangeState(r)
    try {
      localStorage.setItem(RANGE_KEY, r)
    } catch {
      /* private mode: just don't remember it */
    }
  }
  // Same choices as the phone app: every number on the page covers the chosen range.
  const scoped = roundsInRange(rounds, range)
  const s = summarize(scoped, courses)
  const gir = girPercent(scoped)
  const history = summarize(rounds, courses).sorted

  if (!rounds.length) {
    return (
      <div className="space-y-6">
        <PageTitle>Your stats</PageTitle>
        <Card>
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
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle>Your leaderboard</PageTitle>
          <p className="mt-2 text-cream/75">
            {s.count} {s.count === 1 ? 'round' : 'rounds'} · {s.holesPlayed} holes played · ranked by score to par
          </p>
          <label className="mt-3 inline-flex items-center gap-2 text-cream">
            <span className="font-board text-[14px] font-extrabold tracking-[0.1em] uppercase">Show</span>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as Range)}
              className="font-board rounded-md border border-white/25 bg-pine-800 py-1.5 pr-8 pl-3 text-[16px] font-extrabold tracking-[0.04em] text-cream uppercase"
            >
              {RANGES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        </div>
        {s.handicap !== null && (
          <div className="rounded-md bg-pine-800 px-4 py-3 text-cream ring-1 ring-white/10">
            <p className="font-board text-[12px] font-extrabold tracking-[0.12em] text-cream/75 uppercase">Est. handicap</p>
            <div className="mt-1.5">
              <Tiles value={s.handicap.toFixed(1)} size="sm" />
            </div>
          </div>
        )}
      </div>

      {!s.count ? (
        <Card>
          <EmptyState title="No rounds in this range" body="Pick a longer range above to see your stats." />
        </Card>
      ) : (
        <>
      <Leaderboard rounds={scoped} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <StatTile label="Rounds" value={s.count} sub={`${s.holesPlayed} holes played`} />
        <StatTile label="Avg score" value={s.avgScore.toFixed(1)} sub={`${formatToPar(Math.round(s.avgToPar * 10) / 10)} to par`} />
        <StatTile label="Best round" value={s.best ? roundTotal(s.best) : '–'} sub={s.best?.courseName} />
        <StatTile label="Putts / round" value={s.avgPutts.toFixed(1)} sub={`${(s.avgPutts / (s.holesPlayed / s.count)).toFixed(2)} per hole`} />
        <StatTile label="Greens in reg." value={gir === null ? '–' : `${Math.round(gir)}%`} sub="on in par minus 2" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={sectionTitle}>Score to par</h2>
            {s.trend !== null && (
              <span className={`text-sm font-bold ${s.trend >= 0 ? 'text-pine-600' : 'text-flag'}`}>
                {s.trend >= 0 ? '▼' : '▲'} {Math.abs(s.trend).toFixed(1)} vs. previous 3
              </span>
            )}
          </div>
          <div className="mt-4">
            <TrendChart rounds={scoped} />
          </div>
        </Card>

        <Card>
          <h2 className={sectionTitle}>Scoring breakdown</h2>
          <ul className="mt-4 space-y-3.5">
            {DIST.map((d) => {
              const n = s.distribution[d.key]
              const pct = (n / s.holesPlayed) * 100
              return (
                <li key={d.key} className="flex items-center gap-3">
                  <ScoreMark strokes={d.sample[0]} par={d.sample[1]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-ink-900">{d.label}</span>
                      <span className="text-ink-500 tabular-nums">
                        {n} · {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-[2px] bg-mint-200">
                      <div className={`h-full ${d.color}`} style={{ width: `${pct}%` }} />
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
          <h2 className={sectionTitle}>Average by hole type</h2>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {([3, 4, 5] as const).map((p) => {
              const a = s.parAverages[p]
              return (
                <div key={p} className="rounded-md bg-mint-50 p-3 text-center ring-1 ring-line">
                  <p className="font-board text-[13px] font-extrabold tracking-[0.12em] text-ink-500 uppercase">Par {p}s</p>
                  <p className="font-tile mt-1 text-[32px] leading-tight text-ink-900">{a ? a.toFixed(2) : '–'}</p>
                  {a > 0 && <p className="text-sm font-bold text-ink-700">+{(a - p).toFixed(2)}</p>}
                </div>
              )
            })}
          </div>
        </Card>
        <Card>
          <h2 className={sectionTitle}>Putting</h2>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[
              ['Per round', s.avgPutts.toFixed(1)],
              ['1-putts', s.onePuttsPerRound.toFixed(1)],
              ['3-putts', s.threePuttsPerRound.toFixed(1)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-md bg-mint-50 p-3 text-center ring-1 ring-line">
                <p className="font-board text-[13px] font-extrabold tracking-[0.12em] text-ink-500 uppercase">{l}</p>
                <p className="font-tile mt-1 text-[32px] leading-tight text-ink-900">{v}</p>
                <p className="text-sm text-ink-500">per round</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <ClubStatsCard rounds={scoped} />
        </>
      )}

      <SwingLibrary rounds={rounds} />

      <Card>
        <h2 className={sectionTitle}>Round history</h2>
        <ul className="mt-3 divide-y divide-line border-t-2 border-ink-900">
          {history.map((r) => {
            const toPar = roundToPar(r)
            return (
              <li key={r.id}>
                <Link to={`/rounds/${r.id}`} className="-mx-2 flex items-center gap-4 rounded-md px-2 py-3 hover:bg-mint-100">
                  <div className="w-14 shrink-0 text-center">
                    <p className="font-board text-[12px] font-extrabold tracking-[0.1em] text-ink-500 uppercase">
                      {formatDate(r.date, { month: 'short' })}
                    </p>
                    <p className="font-tile text-[24px] leading-none text-ink-900">{formatDate(r.date, { day: 'numeric' })}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink-900">{r.courseName}</p>
                    <p className="text-sm text-ink-500">{roundPutts(r)} putts</p>
                  </div>
                  <span className={`font-tile text-[16px] ${toPar < 0 ? 'text-flag' : 'text-ink-500'}`}>{formatToPar(toPar)}</span>
                  <span className="font-tile grid h-10 min-w-12 place-items-center rounded-[3px] bg-tile px-1.5 text-[24px] text-ink-900 shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.12),0_1px_0_rgba(0,0,0,0.2)]">
                    {roundTotal(r)}
                  </span>
                  <ChevronRight className="size-4 text-ink-400" />
                </Link>
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}
