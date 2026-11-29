import { Play, Smartphone, Video } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { allShots, clubStats, formatDate } from '../lib/stats'
import type { Round } from '../types'
import { CLUBS, SHOT_RESULTS } from '../types'
import { Card } from './ui'
import { VideoDialog } from './VideoDialog'

const RESULT_COLOR: Record<string, string> = {
  Pure: 'bg-pine-900',
  Draw: 'bg-pine-500',
  Fade: 'bg-brass',
  Thin: 'bg-ink-400',
  Fat: 'bg-flag',
}
const sectionTitle = 'font-board text-[22px] font-black tracking-[0.02em] text-ink-900 uppercase'

function PhoneHint({ children }: { children: string }) {
  return (
    <div className="flex items-start gap-3 rounded-md border-2 border-dashed border-line bg-mint-50 px-5 py-6">
      <Smartphone className="mt-0.5 size-5 shrink-0 text-pine-600" aria-hidden="true" />
      <p className="text-sm text-ink-700">{children}</p>
    </div>
  )
}

/** Club-by-club numbers from the shots logged in the phone app. */
export function ClubStatsCard({ rounds }: { rounds: Round[] }) {
  const { user } = useAuth()
  const shots = useMemo(() => allShots(rounds), [rounds])
  const stats = useMemo(() => clubStats(shots, CLUBS), [shots])
  const inBag = new Set(user?.bag ?? [])

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={sectionTitle}>Clubs</h2>
        {stats.length > 0 && (
          <p className="text-sm text-ink-500">
            {shots.length} shots logged
          </p>
        )}
      </div>
      {!stats.length ? (
        <div className="mt-4">
          <PhoneHint>Log shots with the PinPoint phone app (pick the club and how it went) and your club stats appear here.</PhoneHint>
        </div>
      ) : (
        <>
          <div className="mt-4 -mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <caption className="sr-only">Shots, distance and results for each club</caption>
              <thead>
                <tr className="font-board border-b-2 border-ink-900 text-[13px] tracking-[0.1em] text-ink-500 uppercase">
                  <th scope="col" className="py-2 font-extrabold">Club</th>
                  <th scope="col" className="py-2 text-right font-extrabold">Shots</th>
                  <th scope="col" className="py-2 text-right font-extrabold">Avg yd</th>
                  <th scope="col" className="py-2 text-right font-extrabold">Long</th>
                  <th scope="col" className="py-2 pl-6 font-extrabold">How it went</th>
                  <th scope="col" className="py-2 text-right font-extrabold">Pure</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((c) => (
                  <tr key={c.club} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2.5">
                      <span className="font-tile inline-grid h-9 min-w-12 place-items-center rounded-[3px] bg-tile px-1.5 text-[20px] text-ink-900 shadow-[inset_0_calc(var(--tile-depth,2px)*-1)_0_rgba(0,0,0,0.12),0_1px_0_rgba(0,0,0,0.2)]">
                        {c.club}
                      </span>
                      {inBag.size > 0 && !inBag.has(c.club) && <span className="ml-2 text-xs font-medium text-ink-500">not in bag</span>}
                    </th>
                    <td className="font-tile py-2.5 text-right text-[18px]">{c.shots}</td>
                    <td className="font-tile py-2.5 text-right text-[18px]">{c.avgYards != null ? Math.round(c.avgYards) : '–'}</td>
                    <td className="font-tile py-2.5 text-right text-[18px] text-ink-500">{c.longestYards != null ? Math.round(c.longestYards) : '–'}</td>
                    <td className="py-2.5 pl-6">
                      <div
                        className="flex h-3 w-full min-w-40 overflow-hidden rounded-[2px] bg-mint-200"
                        role="img"
                        aria-label={SHOT_RESULTS.map((r) => `${r} ${c.results[r] ?? 0}`).join(', ')}
                      >
                        {SHOT_RESULTS.map((r) =>
                          c.results[r] ? (
                            <span key={r} className={RESULT_COLOR[r]} style={{ width: `${(c.results[r] / c.shots) * 100}%` }} />
                          ) : null,
                        )}
                      </div>
                    </td>
                    <td className="font-tile py-2.5 text-right text-[18px]">{Math.round(c.purePct)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-ink-500">
            Distance is measured from where the previous shot finished, using the phone&apos;s GPS. Tee shots have no starting
            spot yet, so drivers often show no distance.
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-700" aria-label="Key">
            {SHOT_RESULTS.map((r) => (
              <li key={r} className="inline-flex items-center gap-1.5">
                <span className={`size-3 rounded-[2px] ${RESULT_COLOR[r]}`} aria-hidden="true" />
                {r}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

/** Every swing video recorded with the phone app, newest first, filterable by club. */
export function SwingLibrary({ rounds }: { rounds: Round[] }) {
  const clips = useMemo(() => allShots(rounds).filter((s) => s.shot.videoUrl), [rounds])
  const clubs = useMemo(() => CLUBS.filter((c) => clips.some((s) => s.shot.club === c)), [clips])
  const [club, setClub] = useState<string>('All')
  const [playing, setPlaying] = useState<{ src: string; title: string } | null>(null)
  const shown = club === 'All' ? clips : clips.filter((s) => s.shot.club === club)

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={sectionTitle}>Swing videos</h2>
        {clips.length > 0 && <p className="text-sm text-ink-500">{clips.length} recorded</p>}
      </div>
      {!clips.length ? (
        <div className="mt-4">
          <PhoneHint>
            Record your swing in the PinPoint phone app when you log a shot. Every clip shows up here with its club, result and hole.
          </PhoneHint>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter videos by club">
            {['All', ...clubs].map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={club === c}
                onClick={() => setClub(c)}
                className={`font-board rounded-md px-3 py-1.5 text-[15px] font-extrabold tracking-[0.04em] uppercase ${
                  club === c ? 'bg-pine-900 text-cream' : 'bg-tile text-ink-700 ring-1 ring-line hover:bg-mint-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map(({ round, holeIndex, shot }) => {
              const hole = round.holeNumbers?.[holeIndex] ?? holeIndex + 1
              const title = `Hole ${hole} · Shot ${shot.shotNumber} · ${shot.club}`
              return (
                <li key={`${round.id}-${holeIndex}-${shot.shotNumber}`}>
                  <button
                    type="button"
                    onClick={() => setPlaying({ src: shot.videoUrl!, title })}
                    className="group block w-full overflow-hidden rounded-md bg-pine-950 text-left text-cream ring-1 ring-black/20 transition hover:-translate-y-0.5"
                    aria-label={`Play ${title}, ${shot.result}, ${round.courseName}, ${formatDate(round.date)}`}
                  >
                    <span className="relative grid aspect-[4/5] place-items-center bg-[radial-gradient(circle_at_50%_40%,#16503a,#0a2a1e)]">
                      <Video className="absolute top-2.5 left-2.5 size-4 text-cream/60" aria-hidden="true" />
                      <span className="grid size-12 place-items-center rounded-full bg-flag transition group-hover:scale-105">
                        <Play className="size-5 translate-x-px fill-white text-white" aria-hidden="true" />
                      </span>
                      <span className="font-tile absolute right-2.5 bottom-2 left-2.5 text-[26px] leading-none">{shot.club}</span>
                    </span>
                    <span className="block px-3 py-2.5">
                      <span className="block truncate text-sm font-bold">{shot.result} · Hole {hole}</span>
                      <span className="block truncate text-xs text-cream/70">
                        {round.courseName} · {formatDate(round.date)}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-sm text-ink-500">
            Open a round to see every shot on its hole.{' '}
            <Link to={`/rounds/${clips[0].round.id}`} className="font-semibold text-pine-600 hover:underline">
              Latest round with video
            </Link>
          </p>
        </>
      )}
      <VideoDialog src={playing?.src ?? null} title={playing?.title ?? ''} onClose={() => setPlaying(null)} />
    </Card>
  )
}
