import type { HoleScore } from '../types'
import { ScoreMark } from './ScoreMark'

interface Props {
  pars: number[]
  scores: (HoleScore | null)[]
  current?: number
  onSelectHole?: (index: number) => void
  showPutts?: boolean
}

export function Scorecard({ pars, scores, current, onSelectHole, showPutts = false }: Props) {
  const nines =
    pars.length > 9
      ? [
          { label: 'Out', start: 0, size: 9 },
          { label: 'In', start: 9, size: pars.length - 9 },
        ]
      : [{ label: 'Total', start: 0, size: pars.length }]
  const sum = (xs: (number | undefined)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0)

  return (
    <div className="space-y-5">
      {nines.map(({ label, start, size }) => {
        const idx = Array.from({ length: size }, (_, i) => start + i)
        const played = idx.filter((i) => scores[i])
        return (
          <div key={label} className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[560px] border-collapse text-center text-[15px]">
              <tbody>
                <tr className="border-b border-black/[0.07]">
                  <th className="w-20 py-2.5 text-left font-semibold text-ink-500">Hole</th>
                  {idx.map((i) => (
                    <td key={i} className="py-2">
                      {onSelectHole ? (
                        <button
                          type="button"
                          onClick={() => onSelectHole(i)}
                          className={`inline-grid size-8 place-items-center rounded-full font-bold transition ${
                            current === i ? 'bg-pine-600 text-white' : 'text-ink-900 hover:bg-mint-100'
                          }`}
                        >
                          {i + 1}
                        </button>
                      ) : (
                        <span className="font-bold text-ink-900">{i + 1}</span>
                      )}
                    </td>
                  ))}
                  <td className="w-14 py-2 font-bold text-ink-900">{label}</td>
                </tr>
                <tr className="border-b border-black/[0.07] text-ink-500">
                  <th className="py-2.5 text-left font-semibold">Par</th>
                  {idx.map((i) => (
                    <td key={i}>{pars[i]}</td>
                  ))}
                  <td>{sum(idx.map((i) => pars[i]))}</td>
                </tr>
                <tr className={showPutts ? 'border-b border-black/[0.07]' : 'border-b border-black/[0.07]'}>
                  <th className="py-2.5 text-left font-semibold text-ink-500">Score</th>
                  {idx.map((i) => (
                    <td key={i} className="py-1.5">
                      {scores[i] ? <ScoreMark strokes={scores[i]!.strokes} par={pars[i]} /> : null}
                    </td>
                  ))}
                  <td className="font-bold text-ink-900">
                    {played.length ? sum(played.map((i) => scores[i]!.strokes)) : ''}
                  </td>
                </tr>
                {showPutts && (
                  <tr className="text-ink-500">
                    <th className="py-2.5 text-left font-semibold">Putts</th>
                    {idx.map((i) => (
                      <td key={i}>{scores[i]?.putts ?? ''}</td>
                    ))}
                    <td className="font-semibold">{played.length ? sum(played.map((i) => scores[i]!.putts)) : ''}</td>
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
