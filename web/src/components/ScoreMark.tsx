import { scoreType } from '../lib/stats'

/* Scoreboard convention: red under par, ink over par. Circles for under, squares for over. */
const STYLES = {
  eagle: 'rounded-full bg-flag text-white',
  birdie: 'rounded-full ring-2 ring-flag text-flag',
  par: 'text-ink-900',
  bogey: 'rounded-[3px] ring-2 ring-ink-700 text-ink-900',
  double: 'rounded-[3px] bg-ink-900 text-cream',
}

export function ScoreMark({ strokes, par, size = 'md' }: { strokes: number; par: number; size?: 'sm' | 'md' }) {
  const dims = size === 'sm' ? 'size-6 text-[14px]' : 'size-7 text-[17px]'
  return (
    <span className={`font-tile inline-grid place-items-center ${dims} ${STYLES[scoreType(strokes, par)]}`}>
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
