/**
 * Every request the PinPoint iPhone app sends, one function per route.
 * Numbers match docs/API_REQUESTS.md.
 *
 *   import { api, configureApi, setToken } from './api'
 *   configureApi({ baseUrl: 'http://192.168.1.20:5000', onUnauthorized: signOut })
 *   const { token, user } = await api.login('alexmorgan', 'secret123')
 *   setToken(token)
 */
import { File } from 'expo-file-system'

import { request } from './http'
import type {
  AuthResponse,
  Course,
  HoleScore,
  NewShot,
  ProfileUpdate,
  RegisterInput,
  Round,
  Shot,
  User,
  VideoFile,
} from './types'

export { ApiError, configureApi, fileUrl, getToken, setToken } from './http'
export * from './types'

const id = encodeURIComponent

export const api = {
  /* ---------- Auth and profile ---------- */

  /**
   * #1 Register → Create account. No token yet: the server emails a 6-digit code, and
   * verifyEmail (#1b) signs the user in once it's entered.
   */
  register: (input: RegisterInput) =>
    request<{ message: string; user: User }>('POST', '/api/auth/register', input, { auth: false }),

  /** #1b Code screen → Verify. Signs the user in (returns a token). */
  verifyEmail: (login: string, code: string) =>
    request<AuthResponse>('POST', '/api/auth/verify-email', { login: login.trim(), code: code.trim() }, { auth: false }),

  /** #1c Code screen → Send a new code. Same message whether or not the account exists. */
  resendCode: (login: string) =>
    request<{ message: string }>('POST', '/api/auth/resend-code', { login: login.trim() }, { auth: false }).then((r) => r.message),

  /** #2b Sign in → Forgot? Emails a 6-digit reset code. Same message whether or not the account exists. */
  forgotPassword: (login: string) =>
    request<{ message: string }>('POST', '/api/auth/forgot-password', { login: login.trim() }, { auth: false }).then((r) => r.message),

  /** #2c Reset screen → Save new password (then the user signs in with it). */
  resetPassword: (login: string, code: string, password: string) =>
    request<{ message: string }>('POST', '/api/auth/reset-password', { login: login.trim(), code: code.trim(), password }, { auth: false }).then(
      (r) => r.message,
    ),

  /** #2 Login → Sign in. */
  login: (login: string, password: string) =>
    request<AuthResponse>('POST', '/api/auth/login', { login: login.trim(), password }, { auth: false }),

  /** #3 App launch with a saved token, Profile header. */
  me: () => request<{ user: User }>('GET', '/api/auth/me').then((r) => r.user),

  /** #3b Swap the saved token for a fresh one (keeps the app signed in while it's used). */
  refresh: () => request<Omit<AuthResponse, 'message'>>('POST', '/api/auth/refresh'),

  /** #4 Profile → Save changes, or My bag ({ bag }). Send only changed fields. */
  updateProfile: (changes: ProfileUpdate) =>
    request<{ message: string; user: User }>('PATCH', '/api/users/me', changes).then((r) => r.user),

  /* ---------- Courses ---------- */

  /** #5 Courses list: the 10 nearest golf courses (OpenStreetMap), closest first. */
  nearbyCourses: (lat: number, lng: number) =>
    request<Course[]>(
      'GET',
      `/api/courses/nearby?${new URLSearchParams({ lat: String(lat), lng: String(lng) })}`,
      undefined,
      { auth: false },
    ),

  /**
   * #6 Courses search box: course names from OpenStreetMap (2+ characters, partial words match).
   * Pass the phone's location to keep results within ~60 mi, nearest first. Call it after a
   * 300 ms pause in typing (see debounce below), not on every keystroke.
   */
  searchCourses: (q: string, near?: { lat: number; lng: number }) =>
    request<Course[]>(
      'GET',
      `/api/courses/search?${new URLSearchParams({
        q: q.trim(),
        ...(near ? { lat: String(near.lat), lng: String(near.lng) } : {}),
      })}`,
      undefined,
      { auth: false },
    ),

  /** #7 One course with its holes (loaded from OpenStreetMap the first time). */
  getCourse: (courseId: string) =>
    request<Course>('GET', `/api/courses/${id(courseId)}`, undefined, { auth: false }),

  /* ---------- Rounds ---------- */

  /** #8 Courses → Start round. Returns the new in-progress round. */
  startRound: (courseId: string) => request<Round>('POST', '/api/rounds', { courseId }),

  /** #9 Shot logger → Update scorecard (strokes = shots logged + putts). */
  saveHole: (roundId: string, holeNumber: number, strokes: number, putts: number) =>
    request<Round>('PUT', `/api/rounds/${id(roundId)}/holes/${holeNumber}`, { strokes, putts }),

  /** #10 Shot logger → Log shot (at the ball). Location is left out if GPS is off. */
  logShot: (roundId: string, holeNumber: number, shot: NewShot) =>
    request<Shot>('POST', `/api/rounds/${id(roundId)}/holes/${holeNumber}/shots`, shot),

  /** #11 Live Scoring → End round / Finish round. */
  finishRound: (roundId: string) =>
    request<Round>('PATCH', `/api/rounds/${id(roundId)}`, { status: 'completed' }),

  /** #12 Discard round, leave from hole 1, Round detail → Delete round. */
  deleteRound: (roundId: string) => request<void>('DELETE', `/api/rounds/${id(roundId)}`),

  /** #13b Rounds started but not finished (to pick up after the app was closed or signed out). */
  unfinishedRounds: () => request<Round[]>('GET', '/api/rounds?status=in-progress'),

  /** #10b Shot logger → delete a shot logged by mistake. Returns the updated round. */
  deleteShot: (roundId: string, holeNumber: number, shotId: string) =>
    request<Round>('DELETE', `/api/rounds/${id(roundId)}/holes/${holeNumber}/shots/${id(shotId)}`),

  /** #13 Rounds tab, Stats, Courses badges. Newest first. */
  listRounds: () => request<Round[]>('GET', '/api/rounds?status=completed'),

  /** #14 Round detail. */
  getRound: (roundId: string) => request<Round>('GET', `/api/rounds/${id(roundId)}`),

  /** #15 Upload a compressed swing video (≤ 10 s, 720p) for a logged shot. */
  uploadShotVideo: (roundId: string, holeNumber: number, shotId: string, file: VideoFile) => {
    const form = new FormData()
    // Expo's fetch doesn't send React Native's { uri, name, type } file objects ("Unsupported
    // FormDataPart implementation"). An expo-file-system File works: fetch reads its bytes, and
    // its name and type (video/quicktime for the camera's .mov) go in the part's headers.
    form.append('video', new File(file.uri) as unknown as Blob)
    return request<{ videoUrl: string }>(
      'POST',
      `/api/rounds/${id(roundId)}/holes/${holeNumber}/shots/${id(shotId)}/video`,
      form,
    )
  },
}

/* ---------- Helpers ---------- */

/** Wait until the user stops typing before searching: debounce(search, 300). */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: A) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}

/** "5.7 mi" for a course card. */
export const milesAway = (c: Course) =>
  c.distanceMeters == null ? '' : `${(c.distanceMeters / 1609.34).toFixed(1)} mi`

/* ---------- Calculated on the phone (no API route) ---------- */

/** Green in regulation: reached the green with two putts to spare. */
export const isGir = (h: HoleScore) =>
  h.strokes != null && h.putts != null && h.strokes - h.putts <= h.par - 2

/** Average strokes per hole on par 3s, 4s and 5s across rounds. */
export function scoringByPar(rounds: Round[]) {
  const sums: Record<number, { strokes: number; holes: number }> = {}
  for (const r of rounds)
    for (const h of r.score)
      if (h.strokes != null) {
        sums[h.par] ??= { strokes: 0, holes: 0 }
        sums[h.par].strokes += h.strokes
        sums[h.par].holes += 1
      }
  return [3, 4, 5].map((par) => ({
    par,
    average: sums[par] ? sums[par].strokes / sums[par].holes : null,
  }))
}

/** Courses badges: rounds played, average, best and last date per course. */
export function courseHistory(rounds: Round[]) {
  const byCourse = new Map<string, { played: number; average: number; best: number; last: string }>()
  for (const r of rounds) {
    if (r.status !== 'completed' || !r.holesPlayed) continue
    const cur = byCourse.get(r.courseId)
    if (!cur) {
      byCourse.set(r.courseId, { played: 1, average: r.totalStrokes, best: r.totalStrokes, last: r.startedAt })
    } else {
      cur.average = (cur.average * cur.played + r.totalStrokes) / (cur.played + 1)
      cur.played += 1
      cur.best = Math.min(cur.best, r.totalStrokes)
      if (r.startedAt > cur.last) cur.last = r.startedAt
    }
  }
  return byCourse
}
