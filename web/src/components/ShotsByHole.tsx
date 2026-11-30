import { MapPin, Play, Smartphone } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { allShots } from '../lib/stats'
import type { Round } from '../types'
import { ScoreMark } from './ScoreMark'
import { VideoDialog } from './VideoDialog'

const ShotMap = lazy(() => import('./ShotMap').then((m) => ({ default: m.ShotMap })))

const RESULT_TONE: Record<string, string> = {
  Pure: 'bg-pine-900 text-cream',
  Draw: 'bg-tile text-ink-900 ring-1 ring-line',
  Fade: 'bg-tile text-ink-900 ring-1 ring-line',
  Thin: 'bg-mint-200 text-ink-900',
  Fat: 'bg-mint-200 text-ink-900',
}

/**
 * The shots the player logged in the phone app for each hole: club, how it went,
 * distance from the previous shot (from GPS), a swing video when one was recorded,
 * and a satellite map of where each shot finished.
 */
export function ShotsByHole({ round }: { round: Round }) {
  const holes = round.shots ?? []
  const firstMapped = holes.findIndex((h) => h.some((s) => s.location))
  const [mapHole, setMapHole] = useState(firstMapped)
  const [video, setVideo] = useState<{ src: string; title: string } | null>(null)
  const yards = new Map(allShots([round]).map((r) => [`${r.holeIndex}-${r.shot.shotNumber}`, r.yards]))
  const any = holes.some((h) => h.length)

  if (!any) {
    return (
      <div className="flex items-start gap-3 rounded-md border-2 border-dashed border-line bg-mint-50 px-5 py-6">
        <Smartphone className="mt-0.5 size-5 shrink-0 text-pine-600" aria-hidden="true" />
        <p className="text-sm text-ink-700">
          No shots were logged for this round. Clubs, shot results, GPS and swing videos appear here for rounds played with the
          PinPoint phone app.
        </p>
      </div>
    )
  }

  const holeNo = (i: number) => round.holeNumbers?.[i] ?? i + 1

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <ol className="divide-y divide-line border-y border-line">
        {holes.map((shots, i) => (
          <li key={i} className={`py-3 ${mapHole === i ? 'bg-mint-100/70' : ''} -mx-2 px-2`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2.5">
                <span className="font-board text-[17px] font-black text-ink-900 uppercase">Hole {holeNo(i)}</span>
                <span className="text-sm text-ink-500">
                  Par {round.pars[i]} · {round.scores[i].putts} {round.scores[i].putts === 1 ? 'putt' : 'putts'}
                </span>
                <ScoreMark strokes={round.scores[i].strokes} par={round.pars[i]} size="sm" />
              </p>
              {shots.some((s) => s.location) && (
                <button
                  type="button"
                  onClick={() => setMapHole(i)}
                  aria-pressed={mapHole === i}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-semibold text-pine-600 hover:bg-mint-100 aria-pressed:text-ink-900"
                >
                  <MapPin className="size-4" aria-hidden="true" /> {mapHole === i ? 'On map' : 'Show on map'}
                </button>
              )}
            </div>
            {shots.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`Hole ${holeNo(i)} shots`}>
                {shots.map((s) => {
                  const y = yards.get(`${i}-${s.shotNumber}`)
                  const label = (
                    <>
                      <span className="font-tile text-[15px]">{s.shotNumber}.</span>
                      <span className="font-bold">{s.club}</span>
                      <span>· {s.result}</span>
                      {y != null && <span className="font-tile text-[15px] opacity-80">· {Math.round(y)} yd</span>}
                    </>
                  )
                  return (
                    <li key={s.shotNumber}>
                      {s.videoUrl ? (
                        <button
                          type="button"
                          onClick={() => setVideo({ src: s.videoUrl!, title: `Hole ${holeNo(i)} · Shot ${s.shotNumber} · ${s.club}` })}
                          className="inline-flex items-center gap-1.5 rounded-[4px] bg-flag px-2.5 py-1.5 text-[13px] text-white hover:bg-flag-700"
                          aria-label={`Watch swing video: hole ${holeNo(i)}, shot ${s.shotNumber}, ${s.club}, ${s.result}`}
                        >
                          <Play className="size-3.5 fill-white" aria-hidden="true" />
                          {label}
                        </button>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-[13px] ${RESULT_TONE[s.result] ?? RESULT_TONE.Draw}`}>
                          {label}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-ink-500">No shots logged</p>
            )}
          </li>
        ))}
      </ol>

      {firstMapped >= 0 && mapHole >= 0 && (
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="font-board mb-2 text-[14px] font-extrabold tracking-[0.12em] text-ink-500 uppercase">
            Hole {holeNo(mapHole)} · where each shot finished
          </p>
          <Suspense fallback={<div className="h-[300px] animate-pulse rounded-md bg-mint-200" />}>
            <ShotMap shots={holes[mapHole]} className="h-[300px] lg:h-[380px]" />
          </Suspense>
          <p className="mt-2 text-xs text-ink-500">From the phone's GPS when each shot was logged. Red is the last full shot before putting.</p>
        </div>
      )}

      <VideoDialog src={video?.src ?? null} title={video?.title ?? ''} onClose={() => setVideo(null)} />
    </div>
  )
}
