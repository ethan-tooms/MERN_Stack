/** Small helpers shared by the screens. */
import { isGir, scoringByPar } from '@/api'
import type { Course, HoleScore, Round } from '@/api'

/** "(407) 555-0100" — always shown and saved in this format. */
export function formatPhone(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 10)
  if (!d) return ''
  if (d.length <= 3) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

/** "+3", "E", "-1" */
export const relText = (rel: number) => (rel === 0 ? 'E' : `${rel > 0 ? '+' : ''}${rel}`)

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Totals for the holes that have a score. */
export function roundTotals(round: Round) {
  const played = round.score.filter((h) => h.strokes != null)
  const total = played.reduce((t, h) => t + (h.strokes ?? 0), 0)
  const rel = played.reduce((t, h) => t + (h.strokes ?? 0) - h.par, 0)
  const putts = played.reduce((t, h) => t + (h.putts ?? 0), 0)
  return { played: played.length, total, rel, putts }
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export const milesText = (c: Course) =>
  c.distanceMeters == null ? '' : `${(c.distanceMeters / 1609.34).toFixed(1)} mi`

/** Elapsed time since start: "42:10" or "1:42:10" → shown as "1:42". */
export function elapsed(startIso: string, now = Date.now()) {
  const mins = Math.max(0, Math.floor((now - new Date(startIso).getTime()) / 60000))
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`
}

/** Strokes vs par for one hole → style key. */
export function holeResult(h: HoleScore) {
  if (h.strokes == null) return 'none'
  const d = h.strokes - h.par
  return d < 0 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : 'double'
}

/** Everything the Stats screen shows, calculated from completed rounds. */
export function statsFor(rounds: Round[]) {
  const done = rounds.filter((r) => r.status === 'completed' && r.holesPlayed > 0)
  const full = done.filter((r) => r.holesPlayed === r.score.length)
  const scored = full.length ? full : done
  const avg = scored.length ? scored.reduce((t, r) => t + r.totalStrokes, 0) / scored.length : null
  const best = scored.reduce<Round | null>((b, r) => (!b || r.totalStrokes < b.totalStrokes ? r : b), null)
  const holes = done.flatMap((r) => r.score.filter((h) => h.strokes != null))
  const gir = holes.length ? (holes.filter(isGir).length / holes.length) * 100 : null
  // Per-round numbers use complete rounds only (a 1-hole round would skew them);
  // per-hole numbers (GIR, scoring by par) use every hole played.
  const puttsPerRound = scored.length ? scored.reduce((t, r) => t + r.totalPutts, 0) / scored.length : null
  return {
    rounds: done,
    avg,
    best,
    gir,
    puttsPerRound,
    byPar: scoringByPar(done),
    chart: scored.slice(0, 10).reverse(),
  }
}
