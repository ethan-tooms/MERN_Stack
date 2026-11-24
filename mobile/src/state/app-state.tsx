/**
 * App state. Everything is saved on the server (request numbers match docs/API_REQUESTS.md):
 * - Sign in (#2), register (#1), restoring a saved sign-in (#3), profile and bag edits (#4).
 * - Rounds: start (#8), save a hole (#9), log a shot (#10), finish (#11), discard / delete (#12),
 *   and the finished rounds list (#13), loaded after sign-in.
 * - Nearby courses (#5) and course search (#6) are loaded by the Courses screen itself.
 * Shots and hole scores show at once and are then confirmed by the server; if the server
 * refuses, the change is undone and the reason is shown as a notice.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { api, ApiError, configureApi, setToken } from '@/api'
import type { Course, NewShot, ProfileUpdate, RegisterInput, Round, Shot, User } from '@/api'
import { defaultBag } from '@/data/sample'
import { clearToken, loadToken, saveToken } from '@/lib/session'
import { shotLocation } from '@/lib/location'
import { SWING_VIDEO } from '@/lib/video'

/** Live API by default. For a backend on your laptop set EXPO_PUBLIC_API_URL=http://<laptop-ip>:5050 */
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://pinpointgolf.duckdns.org'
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
  /** Courses a round was started at (scoring reads hole yards from here). */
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
  /** Shows the change at once; throws ApiError (and undoes it) if the server refuses. */
  updateProfile: (changes: ProfileUpdate) => Promise<void>
  /** Throws ApiError if the round couldn't be started. */
  startRound: (course: Course) => Promise<void>
  setHole: (index: number) => void
  /** A swing video recorded for the next shot (local file), uploaded when that shot is logged. */
  pendingVideo: string | null
  setPendingVideo: (uri: string | null) => void
  logShot: (shot: NewShot) => void
  saveHole: (strokes: number, putts: number) => void
  /** true when the round was saved (or there was nothing to save); false shows a notice. */
  finishRound: () => Promise<boolean>
  discardRound: () => Promise<boolean>
  deleteRound: (id: string) => Promise<boolean>
}

/** The message to show people for a failed request. */
const errorText = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'

/** The round with one hole's shots changed (only when it is still that round). */
const onHole = (r: Round | null, roundId: string, holeNumber: number, change: (shots: Shot[]) => Shot[]) =>
  r && r._id === roundId
    ? { ...r, score: r.score.map((h) => (h.holeNumber === holeNumber ? { ...h, shots: change(h.shots) } : h)) }
    : r

/** #12 Delete a round on the server. One that's already gone (404) counts as deleted. */
async function deleteOnServer(id: string) {
  try {
    await api.deleteRound(id)
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) throw e
  }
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
  const [courses, setCourses] = useState<Course[]>([])
  const [rounds, setRounds] = useState<Round[]>([])
  const [active, setActive] = useState<Round | null>(null)
  const [hole, setHole] = useState(0)
  const [pendingVideo, setPendingVideo] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  const notify = useCallback((m: string) => setNotice(m), [])
  const clearNotice = useCallback(() => setNotice(''), [])

  const signOut = useCallback(() => {
    setToken(null)
    clearToken()
    setUser(null)
    setActive(null)
    setPendingVideo(null)
    setRounds([])
    setCourses([])
  }, [])

  // #13 After sign-in (or a restored sign-in): the user's finished rounds, newest first.
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    api
      .listRounds()
      .then((list) => {
        if (!cancelled) setRounds(list)
      })
      .catch((e) => {
        if (!cancelled) setNotice(`Couldn't load your rounds. ${errorText(e)}`)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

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

  // #4 api.updateProfile: shown at once, undone if the server refuses (the error is rethrown).
  const updateProfile = useCallback(
    async (changes: ProfileUpdate) => {
      const before = user
      setUser((u) => (u ? { ...u, ...changes } : u))
      try {
        const saved = await api.updateProfile(changes)
        setUser(toUser(saved as ServerUser))
      } catch (e) {
        setUser(before)
        throw e
      }
    },
    [user],
  )

  // #8 api.startRound. The server loads the course's holes from OpenStreetMap if needed.
  const startRound = useCallback(async (course: Course) => {
    const round = await api.startRound(course._id)
    setActive(round)
    setPendingVideo(null)
    setHole(0)
    setCourses((list) => [course, ...list.filter((c) => c._id !== course._id)])
    // The course now has its holes (and yards) saved on the server: keep that copy for scoring.
    api
      .getCourse(course._id)
      .then((full) => setCourses((list) => list.map((c) => (c._id === full._id ? full : c))))
      .catch(() => {})
  }, [])

  // #15 api.uploadShotVideo: sends the recorded file as it is (it's already compressed).
  // If the upload fails the shot stays saved, without a video, and a notice says why.
  const uploadVideo = useCallback((roundId: string, holeNumber: number, shotId: string, uri: string) => {
    const setVideoUrl = (videoUrl: string | null) =>
      setActive((r) =>
        onHole(r, roundId, holeNumber, (shots) => shots.map((s) => (s._id === shotId ? { ...s, videoUrl } : s))),
      )
    api
      .uploadShotVideo(roundId, holeNumber, shotId, { uri, ...SWING_VIDEO.file })
      .then(({ videoUrl }) => {
        setVideoUrl(videoUrl)
        setNotice('Swing video saved')
      })
      .catch((e) => {
        setVideoUrl(null)
        setNotice(`Shot saved, but its swing video didn't upload. ${errorText(e)}`)
      })
  }, [])

  // #10 api.logShot: the shot shows at once, then is swapped for the server's copy.
  // It's sent with the phone's GPS position (where the ball finished: shots are logged at the
  // ball), or without one if location is off or slow. A swing video recorded for this shot
  // (pendingVideo) is uploaded once the shot is saved.
  const logShot = useCallback(
    (shot: NewShot) => {
      if (!active) return
      const roundId = active._id
      const holeNumber = active.score[hole].holeNumber
      const tempId = `temp-${Date.now()}`
      const video = pendingVideo
      setPendingVideo(null)

      setActive((r) =>
        onHole(r, roundId, holeNumber, (shots) => [
          ...shots,
          {
            _id: tempId,
            shotNumber: shots.length + 1,
            club: shot.club,
            result: shot.result,
            location: shot.location ?? null,
            // The local file plays right away; the server's URL replaces it after upload
            videoUrl: video,
            loggedAt: new Date().toISOString(),
          },
        ]),
      )
      ;(shot.location ? Promise.resolve(shot.location) : shotLocation())
        .then((location) => api.logShot(roundId, holeNumber, location ? { ...shot, location } : shot))
        .then((saved) => {
          const withVideo = video ? { ...saved, videoUrl: video } : saved
          setActive((r) =>
            onHole(r, roundId, holeNumber, (shots) =>
              shots.some((s) => s._id === tempId)
                ? shots.map((s) => (s._id === tempId ? withVideo : s))
                : shots.some((s) => s._id === saved._id)
                  ? shots
                  : [...shots, withVideo],
            ),
          )
          if (video) uploadVideo(roundId, holeNumber, saved._id, video)
        })
        .catch((e) => {
          setActive((r) => onHole(r, roundId, holeNumber, (shots) => shots.filter((s) => s._id !== tempId)))
          setNotice(`Shot not saved${video ? ' (with its swing video)' : ''}. ${errorText(e)}`)
        })
    },
    [active, hole, pendingVideo, uploadVideo],
  )

  // #9 api.saveHole: the score shows at once, then the server's round (with its totals) replaces it.
  const saveHole = useCallback(
    (strokes: number, putts: number) => {
      if (!active) return
      const roundId = active._id
      const before = active.score[hole]
      const holeNumber = before.holeNumber
      const setScore = (r: Round | null, s: number | null, p: number | null) =>
        r && r._id === roundId
          ? totals({ ...r, score: r.score.map((h) => (h.holeNumber === holeNumber ? { ...h, strokes: s, putts: p } : h)) })
          : r

      setActive((r) => setScore(r, strokes, putts))
      api
        .saveHole(roundId, holeNumber, strokes, putts)
        .then((saved) => setActive((r) => (r && r._id === roundId ? saved : r)))
        .catch((e) => {
          setActive((r) => setScore(r, before.strokes, before.putts))
          setNotice(`Hole ${holeNumber} not saved. ${errorText(e)}`)
        })
    },
    [active, hole],
  )

  // #11 api.finishRound, or #12 api.deleteRound when nothing was scored.
  const finishRound = useCallback(async () => {
    if (!active) return true
    try {
      if (totals(active).holesPlayed) {
        const done = await api.finishRound(active._id)
        setRounds((list) => [done, ...list.filter((r) => r._id !== done._id)])
        const rel = done.score.reduce((t, h) => (h.strokes != null ? t + h.strokes - h.par : t), 0)
        setNotice(
          `Round saved · ${done.totalStrokes} (${rel === 0 ? 'E' : `${rel > 0 ? '+' : ''}${rel}`}) thru ${done.holesPlayed}`,
        )
      } else {
        await deleteOnServer(active._id)
        setNotice('Round ended · nothing to save')
      }
      setActive(null)
      return true
    } catch (e) {
      setNotice(`Round not saved. ${errorText(e)}`)
      return false
    }
  }, [active])

  // #12 api.deleteRound
  const discardRound = useCallback(async () => {
    if (!active) return true
    try {
      await deleteOnServer(active._id)
      setActive(null)
      setNotice('Round discarded')
      return true
    } catch (e) {
      setNotice(`Round not discarded. ${errorText(e)}`)
      return false
    }
  }, [active])

  const deleteRound = useCallback(async (id: string) => {
    try {
      await deleteOnServer(id)
      setRounds((list) => list.filter((r) => r._id !== id))
      setNotice('Round deleted')
      return true
    } catch (e) {
      setNotice(`Round not deleted. ${errorText(e)}`)
      return false
    }
  }, [])

  const value = useMemo<AppState>(
    () => ({
      user,
      ready,
      courses,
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
      pendingVideo,
      setPendingVideo,
      logShot,
      saveHole,
      finishRound,
      discardRound,
      deleteRound,
    }),
    [user, ready, courses, rounds, active, hole, pendingVideo, notice, notify, clearNotice, signIn, register, signOut, updateProfile, startRound, logShot, saveHole, finishRound, discardRound, deleteRound],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside AppStateProvider')
  return v
}
