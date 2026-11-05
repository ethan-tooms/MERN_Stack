import type { ActiveRound } from '../types'

const KEY = 'pinpoint.activeRound'

export function getActiveRound(): ActiveRound | null {
  const raw = localStorage.getItem(KEY)
  return raw ? JSON.parse(raw) : null
}

export function saveActiveRound(round: ActiveRound) {
  localStorage.setItem(KEY, JSON.stringify(round))
}

export function clearActiveRound() {
  localStorage.removeItem(KEY)
}
