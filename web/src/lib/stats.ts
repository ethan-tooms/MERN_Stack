import type { Course, Round } from '../types'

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
