/**
 * App state.
 * - Connected to the backend: sign in (#2), register (#1), restoring a saved sign-in (#3).
 * - Still sample data: courses, rounds, profile edits. Each of those actions notes the API request
 *   (docs/API_REQUESTS.md) it turns into once the backend route is built.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { api, configureApi, setToken } from '@/api'
import type { Club, Course, NewShot, ProfileUpdate, RegisterInput, Round, User } from '@/api'
import { defaultBag, defaultPars, sampleCourses, sampleRounds } from '@/data/sample'
import { clearToken, loadToken, saveToken } from '@/lib/session'

/** Live API by default. For a backend on your laptop set EXPO_PUBLIC_API_URL=http://<laptop-ip>:5000 */
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://mern.pinpointgolf.xyz'
configureApi({ baseUrl: API_URL })

/** The backend returns `id` (login, me) or `_id` (register), and no `bag` yet. */
type ServerUser = Partial<User> & { _id?: string; login: string }
const toUser = (u: ServerUser): User => ({
  id: String(u.id ?? u._id ?? ''),
  login: u.login,
  firstName: u.firstName ?? '',
  lastName: u.lastName ?? '',
  email: u.email ?? '',
  phone: u.phone ?? '',
  bag: u.bag?.length ? u.bag : defaultBag,
})

type AppState = {
  user: User | null
  /** false until a saved sign-in has been checked on launch */
  ready: boolean
  courses: Course[]
  rounds: Round[]
  active: Round | null
  hole: number
  notice: string
  notify: (message: string) => void
  clearNotice: () => void
  /** Throws ApiError with a message for people (e.g. "Invalid login or password"). */
  signIn: (login: string, password: string, keep: boolean) => Promise<void>
  /** Throws ApiError (e.g. 409 "Login already exists"). */
  register: (input: RegisterInput) => Promise<void>
  signOut: () => void
  updateProfile: (changes: ProfileUpdate) => void
  startRound: (course: Course) => void
  setHole: (index: number) => void
  logShot: (shot: NewShot) => void
  saveHole: (strokes: number, putts: number) => void
  finishRound: () => void
  discardRound: () => void
  deleteRound: (id: string) => void
}

const Ctx = createContext<AppState | null>(null)

const totals = (r: Round): Round => {
  const played = r.score.filter((h) => h.strokes != null)
  return {
    ...r,
    totalStrokes: played.reduce((t, h) => t + (h.strokes ?? 0), 0),
    totalPutts: played.reduce((t, h) => t + (h.putts ?? 0), 0),
    holesPlayed: played.length,
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [rounds, setRounds] = useState<Round[]>(sampleRounds)
  const [active, setActive] = useState<Round | null>(null)
  const [hole, setHole] = useState(0)
  const [notice, setNotice] = useState('')

  const notify = useCallback((m: string) => setNotice(m), [])
  const clearNotice = useCallback(() => setNotice(''), [])

  const signOut = useCallback(() => {
    setToken(null)
    clearToken()
    setUser(null)
    setActive(null)
  }, [])

  // Any 401 from the server (expired or invalid token) signs the user out.
  useEffect(() => {
    configureApi({
      onUnauthorized: () => {
        signOut()
        setNotice('Your session has expired. Please sign in again.')
      },
    })
  }, [signOut])

  // On launch: if "Keep me signed in" saved a token, check it with #3 api.me.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const saved = await loadToken()
      if (saved) {
        setToken(saved)
        try {
          const me = await api.me()
          if (!cancelled) setUser(toUser(me as ServerUser))
        } catch {
          setToken(null)
          clearToken()
        }
      }
      if (!cancelled) setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // #2 api.login
  const signIn = useCallback(async (login: string, password: string, keep: boolean) => {
    const res = await api.login(login, password)
    setToken(res.token)
    if (keep) await saveToken(res.token)
    else await clearToken()
    setUser(toUser(res.user as ServerUser))
  }, [])

  // #1 api.register (the server logs the new user straight in)
  const register = useCallback(async (input: RegisterInput) => {
    const res = await api.register(input)
    setToken(res.token)
    await saveToken(res.token)
    setUser(toUser(res.user as ServerUser))
  }, [])

  // #4 api.updateProfile
  const updateProfile = useCallback((changes: ProfileUpdate) => {
    setUser((u) => (u ? { ...u, ...changes, bag: (changes.bag ?? u.bag) as Club[] } : u))
  }, [])

  // #8 api.startRound (the backend loads holes from OpenStreetMap if needed)
  const startRound = useCallback((course: Course) => {
    const pars = course.holes.length ? course.holes.map((h) => h.par) : defaultPars
    const now = new Date().toISOString()
    setActive({
      _id: `live-${Date.now()}`,
      userId: 'u1',
      courseId: course._id,
      courseName: course.courseName,
      status: 'in-progress',
      startedAt: now,
      finishedAt: null,
      date: now,
      totalStrokes: 0,
      totalPutts: 0,
      totalPar: pars.reduce((t, p) => t + p, 0),
      holesPlayed: 0,
      score: pars.map((par, i) => ({
        holeNumber: i + 1,
        par,
        strokes: null,
        putts: null,
        shots: [],
        ...(course.holes.length ? {} : { parEstimated: true }),
      })),
    })
    setHole(0)
  }, [])

  // #10 api.logShot (location is added with GPS in a later step)
  const logShot = useCallback(
    (shot: NewShot) =>
      setActive((r) => {
        if (!r) return r
        const score = r.score.map((h, i) => {
          if (i !== hole) return h
          return {
            ...h,
            shots: [
              ...h.shots,
              {
                _id: `${r._id}-${i}-${h.shots.length + 1}`,
                shotNumber: h.shots.length + 1,
                club: shot.club,
                result: shot.result,
                location: shot.location ?? null,
                videoUrl: null,
                loggedAt: new Date().toISOString(),
              },
            ],
          }
        })
        return { ...r, score }
      }),
    [hole],
  )

  // #9 api.saveHole
  const saveHole = useCallback(
    (strokes: number, putts: number) =>
      setActive((r) =>
        r ? totals({ ...r, score: r.score.map((h, i) => (i === hole ? { ...h, strokes, putts } : h)) }) : r,
      ),
    [hole],
  )

  // #11 api.finishRound, or #12 api.deleteRound when nothing was scored
  const finishRound = useCallback(() => {
    if (!active) return
    const done = totals(active)
    if (done.holesPlayed) {
      const rel = done.score.reduce((t, h) => (h.strokes != null ? t + h.strokes - h.par : t), 0)
      setRounds((list) => [{ ...done, status: 'completed', finishedAt: new Date().toISOString() }, ...list])
      setNotice(
        `Round saved · ${done.totalStrokes} (${rel === 0 ? 'E' : `${rel > 0 ? '+' : ''}${rel}`}) thru ${done.holesPlayed}`,
      )
    } else {
      setNotice('Round ended · nothing to save')
    }
    setActive(null)
  }, [active])

  // #12 api.deleteRound
  const discardRound = useCallback(() => {
    setActive(null)
    setNotice('Round discarded')
  }, [])

  const deleteRound = useCallback((id: string) => {
    setRounds((list) => list.filter((r) => r._id !== id))
    setNotice('Round deleted')
  }, [])

  const value = useMemo<AppState>(
    () => ({
      user,
      ready,
      courses: sampleCourses, // #5 api.nearbyCourses
      rounds, // #13 api.listRounds
      active,
      hole,
      notice,
      notify,
      clearNotice,
      signIn,
      register,
      signOut,
      updateProfile,
      startRound,
      setHole,
      logShot,
      saveHole,
      finishRound,
      discardRound,
      deleteRound,
    }),
    [user, ready, rounds, active, hole, notice, notify, clearNotice, signIn, register, signOut, updateProfile, startRound, logShot, saveHole, finishRound, discardRound, deleteRound],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside AppStateProvider')
  return v
}
