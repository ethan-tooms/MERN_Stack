import type { HoleScore } from '../types'
import { ScoreMark } from './ScoreMark'

interface Props {
  pars: number[]
  scores: (HoleScore | null)[]
  current?: number
  onSelectHole?: (index: number) => void
  showPutts?: boolean
  /** Real hole numbers when some holes were not played (defaults to 1, 2, 3…). */
  holeNumbers?: number[]
}

const cell = 'h-11 rounded-[3px] bg-tile shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.1),0_1px_0_rgba(0,0,0,0.18)]'

export function Scorecard({ pars, scores, current, onSelectHole, showPutts = false, holeNumbers }: Props) {
  const no = (i: number) => holeNumbers?.[i] ?? i + 1
  const nines =
    pars.length > 9
      ? [
          { label: 'Out', start: 0, size: 9 },
          { label: 'In', start: 9, size: pars.length - 9 },
        ]
      : [{ label: 'Total', start: 0, size: pars.length }]
  const sum = (xs: (number | undefined)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0)

  return (
    <div className="space-y-4">
      {nines.map(({ label, start, size }) => {
        const idx = Array.from({ length: size }, (_, i) => start + i)
        const played = idx.filter((i) => scores[i])
        return (
          <div key={label} className="-mx-1 overflow-x-auto rounded-md bg-mint-100 px-2 py-2 ring-1 ring-line">
            <table className="w-full min-w-[560px] border-separate border-spacing-[3px] text-center text-[15px]">
              <tbody>
                <tr>
                  <th className="font-board w-16 py-1 text-left text-[13px] font-extrabold tracking-[0.12em] text-pine-900 uppercase">Hole</th>
                  {idx.map((i) => (
                    <td key={i} className="py-0.5">
                      {onSelectHole ? (
                        <button
                          type="button"
                          onClick={() => onSelectHole(i)}
                          aria-label={`Go to hole ${no(i)}`}
                          aria-current={current === i ? 'step' : undefined}
                          className={`font-tile inline-grid size-9 place-items-center rounded-[3px] text-[17px] transition ${
                            current === i ? 'bg-pine-900 text-cream' : 'text-pine-900 hover:bg-mint-200'
                          }`}
                        >
                          {no(i)}
                        </button>
                      ) : (
                        <span className="font-tile text-[17px] text-pine-900">{no(i)}</span>
                      )}
                    </td>
                  ))}
                  <td className="font-board w-14 text-[13px] font-extrabold tracking-[0.12em] text-pine-900 uppercase">{label}</td>
                </tr>
                <tr className="text-ink-500">
                  <th className="font-board py-1 text-left text-[13px] font-extrabold tracking-[0.12em] uppercase">Par</th>
                  {idx.map((i) => (
                    <td key={i} className="font-tile text-[15px]">
                      {pars[i]}
                    </td>
                  ))}
                  <td className="font-tile text-[15px]">{sum(idx.map((i) => pars[i]))}</td>
                </tr>
                <tr>
                  <th className="font-board py-1 text-left text-[13px] font-extrabold tracking-[0.12em] text-ink-500 uppercase">Score</th>
                  {idx.map((i) => (
                    <td key={i} className={`${cell} ${current === i ? 'ring-2 ring-pine-900' : ''}`}>
                      {scores[i] ? <ScoreMark strokes={scores[i]!.strokes} par={pars[i]} /> : null}
                    </td>
                  ))}
                  <td className={`${cell} font-tile bg-mint-50 text-[20px] text-ink-900`}>
                    {played.length ? sum(played.map((i) => scores[i]!.strokes)) : ''}
                  </td>
                </tr>
                {showPutts && (
                  <tr className="text-ink-500">
                    <th className="font-board py-1 text-left text-[13px] font-extrabold tracking-[0.12em] uppercase">Putts</th>
                    {idx.map((i) => (
                      <td key={i} className="font-tile text-[15px]">
                        {scores[i]?.putts ?? ''}
                      </td>
                    ))}
                    <td className="font-tile text-[15px]">{played.length ? sum(played.map((i) => scores[i]!.putts)) : ''}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )
      })}
    </div>
  )
}
