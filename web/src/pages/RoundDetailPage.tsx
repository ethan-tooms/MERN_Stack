import { ArrowLeft, CheckCircle2, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Scorecard } from '../components/Scorecard'
import { ScoreLegend } from '../components/ScoreMark'
import { ShotsByHole } from '../components/ShotsByHole'
import { Card, Eyebrow, StatTile } from '../components/ui'
import { api } from '../lib/api'
import { formatDate, formatToPar, roundPar, roundPutts, roundToPar, roundTotal, scoreType } from '../lib/stats'
import type { Round } from '../types'

export function RoundDetailPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [round, setRound] = useState<Round | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    api.getRound(id!).then(setRound).catch((e: Error) => setError(e.message))
  }, [id])

  if (error) {
    return (
      <Card className="text-center">
        <p className="font-semibold text-ink-900">{error}</p>
        <Link to="/stats" className="mt-3 inline-block font-semibold text-pine-600 hover:underline">
          Back to stats
        </Link>
      </Card>
    )
  }
  if (!round) return null

  const birdies = round.scores.filter((s, i) => ['eagle', 'birdie'].includes(scoreType(s.strokes, round.pars[i]))).length
  const pars = round.scores.filter((s, i) => s.strokes === round.pars[i]).length

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link to="/stats" className="font-board inline-flex items-center gap-1.5 text-[15px] font-extrabold tracking-[0.08em] text-cream/75 uppercase hover:text-cream">
        <ArrowLeft className="size-4" /> All rounds
      </Link>

      {params.get('new') && (
        <div className="flex items-center gap-3 rounded-md bg-cream px-5 py-4 text-pine-900 shadow-[0_2px_0_rgba(0,0,0,0.25)]">
          <CheckCircle2 className="size-6 shrink-0 text-pine-600" />
          <p className="font-bold">Round saved. Nice playing — here's how it went.</p>
        </div>
      )}

      <Card>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Eyebrow>{formatDate(round.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</Eyebrow>
            <h1 className="mt-1 font-board text-3xl leading-none font-black text-ink-900 uppercase">{round.courseName}</h1>
          </div>
          <button
            onClick={() => setConfirmDelete(true)}
            className="grid size-10 shrink-0 place-items-center rounded-full text-ink-400 hover:bg-flag/10 hover:text-flag"
            aria-label="Delete round"
          >
            <Trash2 className="size-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Score" value={roundTotal(round)} sub={`Par ${roundPar(round)}`} />
          <StatTile label="To par" value={formatToPar(roundToPar(round))} />
          <StatTile label="Putts" value={roundPutts(round)} sub={`${(roundPutts(round) / round.scores.length).toFixed(1)} per hole`} />
          <StatTile label="Birdies+" value={birdies} sub={`${pars} pars`} />
        </div>

        <div className="mt-6">
          <Scorecard pars={round.pars} scores={round.scores} holeNumbers={round.holeNumbers} showPutts />
        </div>
        <div className="mt-5">
          <ScoreLegend />
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-board text-[22px] font-black text-ink-900 uppercase">Shots by hole</h2>
          {round.shots?.some((h) => h.some((s) => s.videoUrl)) && (
            <p className="text-sm text-ink-500">Red shots have a swing video. Tap to watch.</p>
          )}
        </div>
        <div className="mt-4">
          <ShotsByHole round={round} />
        </div>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this round?"
        body="It will be removed from your history and stats."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await api.deleteRound(round.id)
          navigate('/stats', { replace: true })
        }}
      />
    </div>
  )
}
