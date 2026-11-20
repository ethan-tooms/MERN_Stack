import { formatDate, formatToPar, roundToPar } from '../lib/stats'
import type { Round } from '../types'

export function TrendChart({ rounds }: { rounds: Round[] }) {
  const data = [...rounds].sort((a, b) => +new Date(a.date) - +new Date(b.date)).slice(-12)
  if (data.length < 2) {
    return <p className="py-10 text-center text-sm text-ink-500">Play at least two rounds to see your trend.</p>
  }
  const W = 600
  const H = 200
  const pad = { l: 36, r: 16, t: 20, b: 32 }
  const vals = data.map(roundToPar)
  const lo = Math.min(...vals) - 2
  const hi = Math.max(...vals) + 2
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (data.length - 1)
  const y = (v: number) => pad.t + ((v - lo) * (H - pad.t - pad.b)) / (hi - lo || 1)
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')
  const ticks = [lo + 2, Math.round((lo + hi) / 2), hi - 2]
  const bestVal = Math.min(...vals)
  const last = vals.length - 1

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Score to par over recent rounds">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#1a1a17" strokeOpacity="0.1" strokeDasharray="3 4" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-500 text-[12px] font-bold" style={{ fontStretch: '70%' }}>
            {formatToPar(t)}
          </text>
        </g>
      ))}
      <path d={line} fill="none" stroke="#0f3a2a" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {vals.map((v, i) => {
        const best = v === bestVal
        return (
          <g key={data[i].id}>
            <rect
              x={x(i) - 6}
              y={y(v) - 6}
              width="12"
              height="12"
              rx="2"
              fill={best ? '#c8262c' : '#fffdf7'}
              stroke={best ? '#fffdf7' : '#0f3a2a'}
              strokeWidth="2.5"
            />
            <text
              x={x(i)}
              y={H - 10}
              textAnchor="middle"
              className={`text-[12px] font-bold ${i === last ? 'fill-ink-900' : 'fill-ink-500'}`}
              style={{ fontStretch: '70%' }}
            >
              {formatDate(data[i].date)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
