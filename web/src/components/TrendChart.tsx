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
  const area = `${line} L${x(vals.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`
  const ticks = [lo + 2, Math.round((lo + hi) / 2), hi - 2]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Score to par over recent rounds">
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2e9a63" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#2e9a63" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#0f3d2a" strokeOpacity="0.07" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-400 text-[11px]">
            {formatToPar(t)}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#trendFill)" />
      <path d={line} fill="none" stroke="#1f7a4d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {vals.map((v, i) => (
        <g key={data[i].id}>
          <circle cx={x(i)} cy={y(v)} r="4.5" fill="#fff" stroke="#1f7a4d" strokeWidth="2.5" />
          <text x={x(i)} y={H - 10} textAnchor="middle" className="fill-ink-400 text-[11px]">
            {formatDate(data[i].date)}
          </text>
        </g>
      ))}
    </svg>
  )
}
