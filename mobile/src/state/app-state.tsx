/**
 * App state. Everything is saved on the server (request numbers match docs/API_REQUESTS.md):
 * - Sign in (#2), register (#1), restoring a saved sign-in (#3, #3b), profile and bag edits (#4).
 * - Rounds: start (#8), save a hole (#9), log or delete a shot (#10, #10b), finish (#11),
 *   discard / delete (#12), the finished rounds list (#13), and picking an unfinished round
 *   back up after sign-in (#13b).
 * - Nearby courses (#5) and course search (#6) are loaded by the Courses screen itself.
 * Shots and hole scores show at once and are then confirmed by the server; if the server
 * refuses, the change is undone and the reason is shown as a notice.
 *
 * Staying signed in: the server's tokens last about an hour, so the app swaps its token for a
 * fresh one (#3b) on launch, whenever it comes back on screen, and every 15 minutes while open.
 *
 * Swing videos (#15) wait on the phone until they upload (src/lib/uploads.ts): no signal or a
 * failed upload just means another try later, never a lost video.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState as NativeAppState } from 'react-native'

import { api, ApiError, configureApi, getToken, setToken } from '@/api'
import type { Course, NewShot, ProfileUpdate, RegisterInput, Round, Shot, User } from '@/api'
import { defaultBag } from '@/data/sample'
import { clearSavedUser, clearToken, loadSavedUser, loadToken, saveToken, saveUser } from '@/lib/session'
import { shotLocation } from '@/lib/location'
import { deleteClip, loadQueue, saveQueue, type QueuedVideo } from '@/lib/uploads'
import { SWING_VIDEO } from '@/lib/video'

/** Live API by default. For a backend on your laptop set EXPO_PUBLIC_API_URL=http://<laptop-ip>:5050 */
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://pinpointgolf.duckdns.org'
configureApi({ baseUrl: API_URL })

/** How often the sign-in is renewed while the app is open (tokens last about an hour) */
const REFRESH_EVERY_MS = 15 * 60 * 1000
/** Coming back on screen renews it too, unless it was renewed this recently */
const REFRESH_MIN_GAP_MS = 2 * 60 * 1000
/** How often waiting swing videos are retried while the app is open */
const UPLOAD_RETRY_MS = 60 * 1000
/** An unfinished round started within this long is picked up again after sign-in */
const RESUME_WITHIN_MS = 18 * 60 * 60 * 1000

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
  /** Creates the account; the server emails a code (not signed in yet). Throws ApiError (e.g. 409 "Login already exists"). */
  register: (input: RegisterInput) => Promise<void>
  /** Checks the emailed code and signs in. Throws ApiError ("That code is wrong or has expired…"). */
  verifyEmail: (login: string, code: string) => Promise<void>
  signOut: () => void
  /** Shows the change at once; throws ApiError (and undoes it) if the server refuses. */
  updateProfile: (changes: ProfileUpdate) => Promise<void>
  /** Throws ApiError if the round couldn't be started. */
  startRound: (course: Course) => Promise<void>
  setHole: (index: number) => void
  /** A swing video recorded for the next shot (local file), uploaded when that shot is logged. */
  pendingVideo: string | null
  setPendingVideo: (uri: string | null) => void
  /** Swing videos saved on the phone and waiting to upload, by shot id */
  waitingVideos: Record<string, string>
  logShot: (shot: NewShot) => void
  /** Removes a logged shot (and its video); shows a notice if the server refuses. */
  deleteShot: (holeNumber: number, shotId: string) => void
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

/** Where to pick a round back up: the hole after the last one played. */
function resumeHole(r: Round) {
  let last = -1
  r.score.forEach((h, i) => {
    if (h.strokes != null || h.shots.length) last = i
  })
  if (last === -1) return 0
  return r.score[last].strokes != null ? Math.min(last + 1, r.score.length - 1) : last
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
  const [queue, setQueue] = useState<QueuedVideo[]>([])
  const [notice, setNotice] = useState('')

  /** "Keep me signed in": renewed tokens are saved on the phone too */
  const keep = useRef(false)
  const lastRefresh = useRef(0)
  /** The upload queue as last saved, read by the uploader (which runs outside renders) */
  const queueRef = useRef<QueuedVideo[]>([])
  const uploading = useRef(false)
  /** The round being played, for code that runs after a request comes back */
  const activeRef = useRef<Round | null>(null)
  useEffect(() => {
    activeRef.current = active
  }, [active])

  const notify = useCallback((m: string) => setNotice(m), [])
  const clearNotice = useCallback(() => setNotice(''), [])

  const updateQueue = useCallback((change: (list: QueuedVideo[]) => QueuedVideo[]) => {
    queueRef.current = change(queueRef.current)
    setQueue(queueRef.current)
    saveQueue(queueRef.current)
  }, [])

  /** Signed out by the server (expired sign-in): a recorded clip and waiting uploads are kept. */
  const endSession = useCallback(() => {
    setToken(null)
    clearToken()
    clearSavedUser()
    keep.current = false
    setUser(null)
    setActive(null)
    setRounds([])
    setCourses([])
  }, [])

  const signOut = useCallback(() => {
    endSession()
    setPendingVideo((uri) => {
      if (uri) deleteClip(uri)
      return null
    })
  }, [endSession])

  /** Signed in (or a saved sign-in checked): remember the token if asked, and who it is. */
  const startSession = useCallback((token: string, serverUser: ServerUser, remember: boolean) => {
    const u = toUser(serverUser)
    setToken(token)
    keep.current = remember
    lastRefresh.current = Date.now()
    if (remember) {
      saveToken(token)
      saveUser(u)
    } else {
      clearToken()
      clearSavedUser()
    }
    setUser(u)
  }, [])

  // #3b Swap the token for a fresh one. A 401 (expired) signs out through onUnauthorized;
  // no signal just means trying again later.
  const refreshSession = useCallback(async () => {
    if (!getToken()) return
    lastRefresh.current = Date.now()
    try {
      const res = await api.refresh()
      setToken(res.token)
      if (keep.current) {
        saveToken(res.token)
        saveUser(toUser(res.user as ServerUser))
      }
    } catch {
      // handled above
    }
  }, [])

  // #13 After sign-in (or a restored sign-in): the user's finished rounds, newest first.
  // #13b And an unfinished round from today, if there is one, so a sign-out or a closed app
  // doesn't split a round in two.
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
    api
      .unfinishedRounds()
      .then((list) => {
        const latest = list.find((r) => Date.now() - new Date(r.startedAt).getTime() < RESUME_WITHIN_MS)
        // Not over a round started on this phone in the meantime
        if (cancelled || !latest || activeRef.current) return
        setActive(latest)
        setHole(resumeHole(latest))
        setNotice(`Picked up your round at ${latest.courseName}`)
        api
          .getCourse(latest.courseId)
          .then((full) => setCourses((cs) => [full, ...cs.filter((c) => c._id !== full._id)]))
          .catch(() => {})
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId])

  // Any 401 from the server (expired or invalid token) signs the user out.
  useEffect(() => {
    configureApi({
      onUnauthorized: () => {
        endSession()
        setNotice('Your session has expired. Please sign in again. Your round will pick up where you left off.')
      },
    })
  }, [endSession])

  // On launch: if "Keep me signed in" saved a token, renew it (#3b). With no signal (on the
  // course), open with the saved profile and renew once the app is back online.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const saved = await loadToken()
      if (saved) {
        setToken(saved)
        try {
          const res = await api.refresh()
          if (!cancelled) startSession(res.token, res.user as ServerUser, true)
        } catch (e) {
          const offline = !(e instanceof ApiError) || e.status === 0 || e.status >= 500
          const savedUser = offline ? await loadSavedUser<User>() : null
          if (savedUser && !cancelled) {
            keep.current = true
            setUser(savedUser)
          } else {
            setToken(null)
            clearToken()
            clearSavedUser()
          }
        }
      }
      if (!cancelled) setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [startSession])

  // While signed in: renew every 15 minutes, and when the app comes back on screen.
  useEffect(() => {
    if (!userId) return
    const timer = setInterval(refreshSession, REFRESH_EVERY_MS)
    const sub = NativeAppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastRefresh.current > REFRESH_MIN_GAP_MS) refreshSession()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [userId, refreshSession])

  // #2 api.login
  const signIn = useCallback(
    async (login: string, password: string, remember: boolean) => {
      const res = await api.login(login, password)
      startSession(res.token, res.user as ServerUser, remember)
    },
    [startSession],
  )

  // #1 api.register: the account is made but not signed in until the emailed code is entered
  const register = useCallback(async (input: RegisterInput) => {
    await api.register(input)
  }, [])

  // #1b api.verifyEmail: the right code signs the new user in (and keeps them signed in)
  const verifyEmail = useCallback(
    async (login: string, code: string) => {
      const res = await api.verifyEmail(login, code)
      startSession(res.token, res.user as ServerUser, true)
    },
    [startSession],
  )

  // #4 api.updateProfile: shown at once, undone if the server refuses (the error is rethrown).
  const updateProfile = useCallback(
    async (changes: ProfileUpdate) => {
      const before = user
      setUser((u) => (u ? { ...u, ...changes } : u))
      try {
        const saved = toUser((await api.updateProfile(changes)) as ServerUser)
        setUser(saved)
        if (keep.current) saveUser(saved)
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
    setHole(0)
    setCourses((list) => [course, ...list.filter((c) => c._id !== course._id)])
    // The course now has its holes (and yards) saved on the server: keep that copy for scoring.
    api
      .getCourse(course._id)
      .then((full) => setCourses((list) => list.map((c) => (c._id === full._id ? full : c))))
      .catch(() => {})
  }, [])

  /* ---------- Swing video uploads (#15) ---------- */

  const setShotVideo = useCallback((roundId: string, holeNumber: number, shotId: string, videoUrl: string | null) => {
    setActive((r) =>
      onHole(r, roundId, holeNumber, (shots) => shots.map((s) => (s._id === shotId ? { ...s, videoUrl } : s))),
    )
  }, [])

  // Sends this user's waiting videos one at a time, oldest first. Stops at the first failure
  // (usually no signal) and tries again later; a clip is deleted only once the server has it.
  const runUploads = useCallback(async () => {
    if (uploading.current || !userId || !getToken()) return
    uploading.current = true
    try {
      for (const item of queueRef.current.filter((v) => v.userId === userId)) {
        try {
          const { videoUrl } = await api.uploadShotVideo(item.roundId, item.holeNumber, item.shotId, {
            uri: item.uri,
            ...SWING_VIDEO.file,
          })
          updateQueue((list) => list.filter((v) => v.shotId !== item.shotId))
          deleteClip(item.uri)
          setShotVideo(item.roundId, item.holeNumber, item.shotId, videoUrl)
          setNotice('Swing video uploaded')
        } catch (e) {
          if (e instanceof ApiError && e.status === 404) {
            // The shot or round was deleted: nothing to attach the video to
            updateQueue((list) => list.filter((v) => v.shotId !== item.shotId))
            deleteClip(item.uri)
            continue
          }
          updateQueue((list) => list.map((v) => (v.shotId === item.shotId ? { ...v, tries: v.tries + 1 } : v)))
          if (item.tries === 0) {
            setNotice(`Swing video saved on your phone. It will upload when the connection is back. ${errorText(e)}`)
          }
          break
        }
      }
    } finally {
      uploading.current = false
    }
  }, [userId, updateQueue, setShotVideo])

  // Load the saved queue once
  useEffect(() => {
    loadQueue().then((list) => {
      // Keep anything queued while the file was loading
      queueRef.current = [...list, ...queueRef.current.filter((v) => !list.some((l) => l.shotId === v.shotId))]
      setQueue(queueRef.current)
    })
  }, [])

  // Retry: after sign-in, when the app comes back on screen, and every minute while any wait
  const waiting = queue.some((v) => v.userId === userId)
  useEffect(() => {
    if (!userId || !waiting) return
    runUploads()
    const timer = setInterval(runUploads, UPLOAD_RETRY_MS)
    const sub = NativeAppState.addEventListener('change', (state) => {
      if (state === 'active') runUploads()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [userId, waiting, runUploads])

  const waitingVideos = useMemo(
    () => Object.fromEntries(queue.filter((v) => v.userId === userId).map((v) => [v.shotId, v.uri])),
    [queue, userId],
  )

  /* ---------- Shots and holes ---------- */

  // #10 api.logShot: the shot shows at once, then is swapped for the server's copy.
  // It's sent with the phone's GPS position (where the ball finished: shots are logged at the
  // ball), or without one if location is off or slow. A swing video recorded for this shot
  // (pendingVideo) goes on the upload queue once the shot is saved.
  const logShot = useCallback(
    (shot: NewShot) => {
      if (!active || !userId) return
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
          if (video) {
            updateQueue((list) => [...list, { userId, roundId, holeNumber, shotId: saved._id, uri: video, tries: 0 }])
            // runs from the effect above once the queue updates; this starts it at once
            setTimeout(runUploads, 0)
          }
        })
        .catch((e) => {
          setActive((r) => onHole(r, roundId, holeNumber, (shots) => shots.filter((s) => s._id !== tempId)))
          // The clip isn't lost: it's ready again for the next try
          if (video) setPendingVideo((current) => current ?? video)
          setNotice(`Shot not saved${video ? ' (your swing video is kept for it)' : ''}. ${errorText(e)}`)
        })
    },
    [active, hole, pendingVideo, userId, updateQueue, runUploads],
  )

  // #10b api.deleteShot: gone at once (the rest renumbered), then the server's round replaces it.
  const deleteShot = useCallback(
    (holeNumber: number, shotId: string) => {
      if (!active || shotId.startsWith('temp-')) return
      const roundId = active._id
      const before = active.score.find((h) => h.holeNumber === holeNumber)?.shots ?? []
      setActive((r) =>
        onHole(r, roundId, holeNumber, (shots) =>
          shots.filter((s) => s._id !== shotId).map((s, i) => ({ ...s, shotNumber: i + 1 })),
        ),
      )
      api
        .deleteShot(roundId, holeNumber, shotId)
        .then((saved) => {
          setActive((r) => (r && r._id === roundId ? saved : r))
          const waitingClip = queueRef.current.find((v) => v.shotId === shotId)
          if (waitingClip) {
            updateQueue((list) => list.filter((v) => v.shotId !== shotId))
            deleteClip(waitingClip.uri)
          }
          setNotice('Shot deleted')
        })
        .catch((e) => {
          setActive((r) => onHole(r, roundId, holeNumber, () => before))
          setNotice(`Shot not deleted. ${errorText(e)}`)
        })
    },
    [active, updateQueue],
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
      verifyEmail,
      signOut,
      updateProfile,
      startRound,
      setHole,
      pendingVideo,
      setPendingVideo,
      waitingVideos,
      logShot,
      deleteShot,
      saveHole,
      finishRound,
      discardRound,
      deleteRound,
    }),
    [user, ready, courses, rounds, active, hole, pendingVideo, waitingVideos, notice, notify, clearNotice, signIn, register, verifyEmail, signOut, updateProfile, startRound, logShot, deleteShot, saveHole, finishRound, discardRound, deleteRound],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside AppStateProvider')
  return v
}
