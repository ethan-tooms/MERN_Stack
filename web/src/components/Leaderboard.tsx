import { Link } from 'react-router'
import { formatDate, formatToPar, roundToPar, roundTotal } from '../lib/stats'
import type { Round } from '../types'

const tile =
  'font-tile h-10 min-w-8 rounded-[2px] bg-tile text-center text-[20px] leading-10 text-ink-900 shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.12),0_1px_0_rgba(0,0,0,0.2)]'
const head = 'font-board pb-1 text-[12px] font-extrabold tracking-[0.06em] text-pine-900'

/**
 * The player's rounds on a hand-slotted tournament board: ranked by score to par
 * (fair across courses), hole-by-hole strokes on white tiles, red when under par on the hole.
 */
export function Leaderboard({ rounds, limit = 5 }: { rounds: Round[]; limit?: number }) {
  if (!rounds.length) return null
  const newest = [...rounds].sort((a, b) => +new Date(b.date) - +new Date(a.date))[0]
  const ranked = [...rounds]
    .sort((a, b) => roundToPar(a) - roundToPar(b) || +new Date(b.date) - +new Date(a.date))
    .slice(0, limit)
  const holes = Math.min(18, Math.max(...ranked.map((r) => r.scores.length)))
  const split = holes > 9
  const front = Array.from({ length: split ? 9 : holes }, (_, i) => i)
  const back = split ? Array.from({ length: holes - 9 }, (_, i) => i + 9) : []
  const sum = (r: Round, idx: number[]) => {
    const played = idx.filter((i) => r.scores[i])
    return played.length ? played.reduce((s, i) => s + r.scores[i].strokes, 0) : ''
  }
  const holeCell = (r: Round, i: number) => {
    const s = r.scores[i]
    if (!s) return <td key={i} className="min-w-8" />
    const under = s.strokes < r.pars[i]
    return (
      <td key={i} className={`${tile} ${under ? '!text-flag' : ''}`}>
        {s.strokes}
      </td>
    )
  }

  return (
    <section className="rounded-lg border-[10px] border-pine-950 bg-[#e9e4d4] shadow-[0_10px_30px_rgba(0,0,0,0.3)]" aria-labelledby="board-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 pt-3.5 sm:px-5">
        <h2 id="board-title" className="font-board text-[22px] font-black tracking-[0.12em] text-pine-900 uppercase">
          Leaders · your rounds
        </h2>
        <p className="font-board text-[13px] font-extrabold tracking-[0.1em] text-ink-500 uppercase">
          <span className="text-flag-700">Red</span> = under par on the hole
        </p>
      </div>
      <div className="overflow-x-auto px-2 pt-1 pb-3 sm:px-3">
        <table className="w-full min-w-[980px] border-separate border-spacing-[3px]">
          <thead>
            <tr>
              <th scope="col" className={`${head} w-10`}><span className="sr-only">Position</span></th>
              <th scope="col" className={`${head} pl-2 text-left`}>ROUND</th>
              {front.map((i) => (
                <th key={i} scope="col" className={head}>
                  {i + 1}
                </th>
              ))}
              {split && <th scope="col" className={head}>OUT</th>}
              {back.map((i) => (
                <th key={i} scope="col" className={head}>
                  {i + 1}
                </th>
              ))}
              {split && <th scope="col" className={head}>IN</th>}
              <th scope="col" className={head}>TOT</th>
              <th scope="col" className={head}>+/−</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((r, pos) => {
              const toPar = roundToPar(r)
              const isNewBest = pos === 0 && r.id === newest.id && rounds.length > 1
              return (
                <tr key={r.id} className="group">
                  <td className={`font-tile w-10 text-center text-[26px] ${pos === 0 ? 'text-flag' : 'text-pine-900'}`}>{pos + 1}</td>
                  <td className="w-56 max-w-56 px-2">
                    <Link to={`/rounds/${r.id}`} className="block rounded-sm leading-tight hover:underline">
                      <span className="font-board block truncate text-[17px] font-extrabold text-ink-900" title={r.courseName}>
                        {r.courseName}
                      </span>
                      <span className="font-board flex items-center gap-1.5 text-[12px] font-bold tracking-[0.1em] text-ink-500 uppercase">
                        {formatDate(r.date)}
                        {isNewBest && <span className="rounded-[2px] bg-flag px-1.5 text-[11px] text-white">New best</span>}
                      </span>
                    </Link>
                  </td>
                  {front.map((i) => holeCell(r, i))}
                  {split && <td className={`${tile} !bg-mint-100`}>{sum(r, front)}</td>}
                  {back.map((i) => holeCell(r, i))}
                  {split && <td className={`${tile} !bg-mint-100`}>{sum(r, back)}</td>}
                  <td className={`${tile} !bg-mint-100 !text-[24px]`}>{roundTotal(r)}</td>
                  <td className={`${tile} !bg-mint-100 ${toPar < 0 ? '!text-flag' : ''}`}>{formatToPar(toPar)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
