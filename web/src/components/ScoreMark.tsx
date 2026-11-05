import { scoreType } from '../lib/stats'

const STYLES = {
  eagle: 'rounded-full bg-amber-500 text-white',
  birdie: 'rounded-full ring-[1.5px] ring-red-500 text-red-600',
  par: 'text-ink-900',
  bogey: 'rounded-[4px] ring-[1.5px] ring-blue-600 text-blue-700',
  double: 'rounded-[4px] bg-blue-600 text-white',
}

export function ScoreMark({ strokes, par, size = 'md' }: { strokes: number; par: number; size?: 'sm' | 'md' }) {
  const dims = size === 'sm' ? 'size-6 text-[12px]' : 'size-7 text-[14px]'
  return (
    <span className={`inline-grid place-items-center font-bold tabular-nums ${dims} ${STYLES[scoreType(strokes, par)]}`}>
      {strokes}
    </span>
  )
}

export function ScoreLegend() {
  const items = [
    { label: 'Eagle', strokes: 3, par: 5 },
    { label: 'Birdie', strokes: 3, par: 4 },
    { label: 'Bogey', strokes: 5, par: 4 },
    { label: 'Double+', strokes: 6, par: 4 },
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-500">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <ScoreMark strokes={i.strokes} par={i.par} size="sm" />
          {i.label}
        </span>
      ))}
    </div>
  )
}
