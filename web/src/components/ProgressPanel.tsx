import { TrendingDown, TrendingUp } from 'lucide-react'
import { Link } from 'react-router'
import { formatDate, formatToPar, roundToPar, roundTotal, summarize } from '../lib/stats'
import type { Course, Round } from '../types'
import { EmptyState, StatTile } from './ui'

export function ProgressPanel({ rounds, courses, limit = 5 }: { rounds: Round[]; courses: Course[]; limit?: number }) {
  const s = summarize(rounds, courses)
  if (!s.count) {
    return (
      <EmptyState
        title="No rounds yet"
        body="Pick a course and start your first round. Your stats and progress will appear here."
      />
    )
  }
  const recent = s.sorted.slice(0, limit)
  const totals = recent.map(roundTotal)
  const min = Math.min(...totals)
  const max = Math.max(...totals)

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Rounds" value={s.count} />
        <StatTile label="Avg to par" value={formatToPar(Math.round(s.avgToPar * 10) / 10)} />
        <StatTile label="Best round" value={s.best ? roundTotal(s.best) : '–'} sub={s.best?.courseName} />
        <StatTile label="Putts / round" value={s.avgPutts.toFixed(1)} />
      </div>

      {s.trend !== null && Math.abs(s.trend) >= 0.1 && (
        <p
          className={`mt-4 flex items-center gap-1.5 text-sm font-semibold ${
            s.trend > 0 ? 'text-pine-600' : 'text-red-600'
          }`}
        >
          {s.trend > 0 ? <TrendingDown className="size-4" /> : <TrendingUp className="size-4" />}
          {Math.abs(s.trend).toFixed(1)} strokes {s.trend > 0 ? 'better' : 'worse'} over your last 3 rounds
        </p>
      )}

      <div className="mt-6 flex items-baseline justify-between">
        <p className="text-xs font-bold tracking-[0.12em] text-ink-500 uppercase">Recent rounds</p>
        <Link to="/stats" className="text-sm font-semibold text-pine-600 hover:underline">
          All stats
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-black/[0.05]">
        {recent.map((r) => {
          const total = roundTotal(r)
          const pct = max === min ? 60 : 25 + (75 * (total - min)) / (max - min)
          return (
            <li key={r.id}>
              <Link to={`/rounds/${r.id}`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-2.5 hover:bg-mint-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-900">{r.courseName}</p>
                  <p className="text-[13px] text-ink-500">{formatDate(r.date)}</p>
                </div>
                <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-black/[0.07] sm:block">
                  <div className="h-full rounded-full bg-pine-500" style={{ width: `${pct}%` }} />
                </div>
                <p className="w-20 text-right tabular-nums">
                  <span className="text-lg font-bold text-ink-900">{total}</span>{' '}
                  <span className="text-sm text-ink-500">({formatToPar(roundToPar(r))})</span>
                </p>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

