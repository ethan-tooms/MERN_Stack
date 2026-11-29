import type { Course, Round, Shot } from '../types'

export const roundTotal = (r: Round) => r.scores.reduce((s, h) => s + h.strokes, 0)
export const roundPar = (r: Round) => r.pars.reduce((s, p) => s + p, 0)
export const roundToPar = (r: Round) => roundTotal(r) - roundPar(r)
export const roundPutts = (r: Round) => r.scores.reduce((s, h) => s + h.putts, 0)

export function formatToPar(n: number) {
  if (n === 0) return 'E'
  return n > 0 ? `+${n}` : `${n}`
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(iso).toLocaleDateString('en-US', opts)
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

export type ScoreType = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double'

export function scoreType(strokes: number, par: number): ScoreType {
  const d = strokes - par
  if (d <= -2) return 'eagle'
  if (d === -1) return 'birdie'
  if (d === 0) return 'par'
  if (d === 1) return 'bogey'
  return 'double'
}

export function summarize(rounds: Round[], courses: Course[] = []) {
  const sorted = [...rounds].sort((a, b) => +new Date(b.date) - +new Date(a.date))
  const count = sorted.length
  const totals = sorted.map(roundTotal)
  const best = sorted.reduce<Round | null>((b, r) => (!b || roundTotal(r) < roundTotal(b) ? r : b), null)

  let trend: number | null = null
  if (count >= 4) {
    const recent = avg(sorted.slice(0, 3).map(roundToPar))
    const prior = avg(sorted.slice(3, 6).map(roundToPar))
    trend = prior - recent // positive = improving
  }

  const distribution: Record<ScoreType, number> = { eagle: 0, birdie: 0, par: 0, bogey: 0, double: 0 }
  const byPar: Record<number, number[]> = { 3: [], 4: [], 5: [] }
  let onePutts = 0
  let threePutts = 0
  for (const r of sorted) {
    r.scores.forEach((s, i) => {
      distribution[scoreType(s.strokes, r.pars[i])]++
      byPar[r.pars[i]]?.push(s.strokes)
      if (s.putts <= 1) onePutts++
      if (s.putts >= 3) threePutts++
    })
  }

  // Simplified handicap estimate: average of the best differentials.
  const diffs = sorted
    .slice(0, 20)
    .map((r) => {
      const c = courses.find((c) => c.id === r.courseId)
      const rating = c?.rating ?? 72
      const slope = c?.slope ?? 113
      return ((roundTotal(r) - rating) * 113) / slope
    })
    .sort((a, b) => a - b)
  const used = diffs.slice(0, Math.max(1, Math.min(8, Math.ceil(diffs.length / 2))))
  const handicap = count ? Math.round(avg(used) * 0.96 * 10) / 10 : null

  return {
    sorted,
    count,
    avgScore: avg(totals),
    avgToPar: avg(sorted.map(roundToPar)),
    avgPutts: avg(sorted.map(roundPutts)),
    best,
    trend,
    distribution,
    holesPlayed: sorted.reduce((n, r) => n + r.scores.length, 0),
    parAverages: { 3: avg(byPar[3]), 4: avg(byPar[4]), 5: avg(byPar[5]) },
    onePuttsPerRound: count ? onePutts / count : 0,
    threePuttsPerRound: count ? threePutts / count : 0,
    handicap,
  }
}

/* ---------------- Ranges (same choices as the phone's Stats screen) ---------------- */

export const RANGES = ['Last 5 rounds', 'Last 10 rounds', 'Last 20 rounds', 'This year', 'All time'] as const
export type Range = (typeof RANGES)[number]

export function roundsInRange(rounds: Round[], range: Range) {
  const sorted = [...rounds].sort((a, b) => +new Date(b.date) - +new Date(a.date))
  if (range === 'All time') return sorted
  if (range === 'This year') {
    const year = new Date().getFullYear()
    return sorted.filter((r) => new Date(r.date).getFullYear() === year)
  }
  return sorted.slice(0, Number(range.split(' ')[1]))
}

/* ---------------- Greens in regulation ---------------- */

/** On the green in (par - 2) strokes or fewer: strokes - putts <= par - 2. */
export const isGir = (strokes: number, putts: number, par: number) => strokes - putts <= par - 2

export function girPercent(rounds: Round[]) {
  let holes = 0
  let hits = 0
  for (const r of rounds) {
    r.scores.forEach((s, i) => {
      holes++
      if (isGir(s.strokes, s.putts, r.pars[i])) hits++
    })
  }
  return holes ? (hits / holes) * 100 : null
}

/* ---------------- Clubs and shots (logged in the phone app) ---------------- */

const EARTH_M = 6_371_000
/** Straight-line distance between two GPS points, in yards. */
export function yardsBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return (2 * EARTH_M * Math.asin(Math.sqrt(h))) / 0.9144
}

export interface ShotRef {
  round: Round
  holeIndex: number
  shot: Shot
  /** Yards from the previous shot's spot (shot 1 has no starting point, so none). */
  yards: number | null
}

/** Every logged shot, newest round first. */
export function allShots(rounds: Round[]): ShotRef[] {
  const out: ShotRef[] = []
  for (const round of [...rounds].sort((a, b) => +new Date(b.date) - +new Date(a.date))) {
    round.shots?.forEach((hole, holeIndex) => {
      hole.forEach((shot, k) => {
        const prev = k > 0 ? hole[k - 1].location : null
        const yards = prev && shot.location ? yardsBetween(prev, shot.location) : null
        // GPS jitter on a tap-in or a bad fix: ignore impossible distances
        out.push({ round, holeIndex, shot, yards: yards !== null && yards >= 3 && yards <= 400 ? yards : null })
      })
    })
  }
  return out
}

export interface ClubStat {
  club: string
  shots: number
  results: Record<string, number>
  /** Share of shots marked Pure, 0-100. */
  purePct: number
  avgYards: number | null
  longestYards: number | null
  videos: number
}

export function clubStats(shots: ShotRef[], order: readonly string[]): ClubStat[] {
  const map = new Map<string, ShotRef[]>()
  for (const s of shots) map.set(s.shot.club, [...(map.get(s.shot.club) ?? []), s])
  const rank = (c: string) => {
    const i = order.indexOf(c)
    return i === -1 ? 99 : i
  }
  return [...map.entries()]
    .map(([club, list]) => {
      const results: Record<string, number> = {}
      list.forEach((s) => (results[s.shot.result] = (results[s.shot.result] ?? 0) + 1))
      const yards = list.map((s) => s.yards).filter((y): y is number => y !== null)
      return {
        club,
        shots: list.length,
        results,
        purePct: ((results.Pure ?? 0) / list.length) * 100,
        avgYards: yards.length ? yards.reduce((a, b) => a + b, 0) / yards.length : null,
        longestYards: yards.length ? Math.max(...yards) : null,
        videos: list.filter((s) => s.shot.videoUrl).length,
      }
    })
    .sort((a, b) => rank(a.club) - rank(b.club))
}
