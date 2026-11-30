import { useCallback, useEffect, useState } from 'react'
import { SAMPLE_LOCATION } from '../data/courses'
import { api } from '../lib/api'
import type { Course, Round } from '../types'

export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api
      .getCourses()
      .then(setCourses)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])
  return { courses, loading, error }
}

/** Courses near a point, via GET /api/courses/nearby (falls back to all courses). */
export function useNearbyCourses(coords: { lat: number; lng: number }, enabled: boolean) {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    setLoading(true)
    api
      .getNearbyCourses(coords.lat, coords.lng)
      .then((c) => !cancelled && (setCourses(c), setError(null)))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [coords.lat, coords.lng, enabled])
  return { courses, loading, error }
}

export function useRounds() {
  const [rounds, setRounds] = useState<Round[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => {
    setLoading(true)
    api
      .getRounds()
      .then(setRounds)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])
  useEffect(reload, [reload])
  return { rounds, loading, error, reload }
}

export type LocationSource = 'pending' | 'device' | 'sample'

const LAST_LOCATION_KEY = 'pinpoint.lastLocation'

/** ~100 m precision: small GPS wobble doesn't change the value, so nothing reloads for it. */
const roundCoords = (c: { lat: number; lng: number }) => ({ lat: +c.lat.toFixed(3), lng: +c.lng.toFixed(3) })

function lastLocation(): { lat: number; lng: number } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_LOCATION_KEY) ?? 'null')
    return saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lng) ? saved : null
  } catch {
    return null
  }
}

/**
 * Device location with a fallback to a sample spot near UCF.
 * coords is usable straight away: the last location this browser reported (or the sample spot),
 * so pages don't wait for GPS, which can take several seconds. It updates when the device answers.
 */
export function useUserLocation() {
  const [coords, setCoords] = useState(() => lastLocation() ?? SAMPLE_LOCATION)
  const [source, setSource] = useState<LocationSource>('pending')

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setSource('sample')
      return
    }
    setSource('pending')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = roundCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        try {
          localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(next))
        } catch {
          /* private mode */
        }
        // Same object when unchanged, so effects that depend on lat/lng don't run again.
        setCoords((c) => (c.lat === next.lat && c.lng === next.lng ? c : next))
        setSource('device')
      },
      () => {
        setCoords((c) => (lastLocation() ? c : SAMPLE_LOCATION))
        setSource('sample')
      },
      { timeout: 8000, maximumAge: 300000 },
    )
  }, [])

  useEffect(locate, [locate])
  return { coords, source, locate }
}

/** One course by id: from the cached list, a recent search, or GET /api/courses/:id. */
export function useCourse(id: string | undefined) {
  const [course, setCourse] = useState<Course | undefined>()
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    if (!id) {
      setLoading(false)
      return
    }
    api
      .getCourse(id)
      .then((c) => !cancelled && setCourse(c))
      .catch(() => !cancelled && setCourse(undefined))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [id])
  return { course, loading }
}

/** Name search (OpenStreetMap on the server), after 2 characters and a 300 ms pause, like the phone app. */
export function useCourseSearch(query: string, coords: { lat: number; lng: number }) {
  const [results, setResults] = useState<Course[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const q = query.trim()
  useEffect(() => {
    if (q.length < 2) {
      setResults([])
      setLoading(false)
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    const timer = setTimeout(() => {
      api
        .searchCourses(q, coords.lat, coords.lng)
        .then((r) => !cancelled && (setResults(r), setError(null)))
        .catch((e: Error) => !cancelled && setError(e.message))
        .finally(() => !cancelled && setLoading(false))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q, coords.lat, coords.lng])
  return { results, loading, error }
}
