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

/** Device location with a fallback to a sample spot near UCF. */
export function useUserLocation() {
  const [coords, setCoords] = useState(SAMPLE_LOCATION)
  const [source, setSource] = useState<LocationSource>('pending')

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setSource('sample')
      return
    }
    setSource('pending')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setSource('device')
      },
      () => {
        setCoords(SAMPLE_LOCATION)
        setSource('sample')
      },
      { timeout: 8000, maximumAge: 300000 },
    )
  }, [])

  useEffect(locate, [locate])
  return { coords, source, locate }
}
