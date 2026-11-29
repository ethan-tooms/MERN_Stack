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
  const bestTotal = s.best ? roundTotal(s.best) : null

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5">
        <StatTile label="Rounds" value={s.count} />
        <StatTile label="Avg to par" value={formatToPar(Math.round(s.avgToPar * 10) / 10)} />
        <StatTile label="Best round" value={s.best ? roundTotal(s.best) : '–'} sub={s.best?.courseName} />
        <StatTile label="Putts / round" value={s.avgPutts.toFixed(1)} />
      </div>

      {s.trend !== null && Math.abs(s.trend) >= 0.1 && (
        <p
          className={`mt-4 flex items-center gap-1.5 text-sm font-bold ${
            s.trend > 0 ? 'text-pine-600' : 'text-flag'
          }`}
        >
          {s.trend > 0 ? <TrendingDown className="size-4" /> : <TrendingUp className="size-4" />}
          {Math.abs(s.trend).toFixed(1)} strokes {s.trend > 0 ? 'better' : 'worse'} over your last 3 rounds
        </p>
      )}

      <div className="mt-6 flex items-baseline justify-between border-b-2 border-ink-900 pb-1.5">
        <p className="font-board text-[13px] font-extrabold tracking-[0.12em] text-ink-900 uppercase">Recent rounds</p>
        <Link to="/stats" className="text-sm font-bold text-pine-600 hover:underline">
          All stats
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {recent.map((r) => {
          const total = roundTotal(r)
          const toPar = roundToPar(r)
          return (
            <li key={r.id}>
              <Link to={`/rounds/${r.id}`} className="-mx-2 flex items-center gap-4 rounded-md px-2 py-2.5 hover:bg-mint-100">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink-900">{r.courseName}</p>
                  <p className="text-[13px] text-ink-500">{formatDate(r.date)}</p>
                </div>
                <span className={`font-tile w-11 text-right text-[15px] ${toPar < 0 ? 'text-flag' : 'text-ink-500'}`}>
                  {formatToPar(toPar)}
                </span>
                <span
                  className={`font-tile grid h-9 min-w-11 place-items-center rounded-[3px] px-1.5 text-[22px] shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.12),0_1px_0_rgba(0,0,0,0.2)] ${
                    total === bestTotal ? 'bg-pine-900 text-cream' : 'bg-tile text-ink-900'
                  }`}
                >
                  {total}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
