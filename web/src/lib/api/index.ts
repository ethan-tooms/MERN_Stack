/**
 * PinPoint API client.
 *
 * Set VITE_API_URL (e.g. https://mern.pinpointgolf.xyz or http://localhost:5000)
 * to talk to the Express backend. Without it, the app runs on a local mock.
 *
 * Backend routes used (all under /api):
 *   POST   /auth/login  (falls back to /login)     { login, password } -> { token, user }
 *   POST   /auth/register (falls back to /register) { firstName, lastName, login, password, email } -> 201 { user }
 *   POST   /auth/verify-email                      { login, code } -> { token, user }
 *   POST   /auth/resend-code                       { login } -> { message }
 *   POST   /auth/forgot-password                   { login } -> { message }
 *   POST   /auth/reset-password                    { login, code, password } -> { message }
 *   GET    /auth/me                                -> { user }
 *   PATCH  /users/me                               { firstName, lastName, email, phone, bag } -> { user }
 *   GET    /courses/search?q&lat&lng              -> ApiCourse[]   (OpenStreetMap-backed)
 *   GET    /courses/:id                            -> ApiCourse
 *   GET    /courses                                -> ApiCourse[]
 *   GET    /courses/nearby?lat&lng&maxDistance     -> ApiCourse[]
 *   GET    /rounds                                 -> ApiRound[]   (current user, from JWT)
 *   GET    /rounds/:id                             -> ApiRound
 *   POST   /rounds                                 ApiRoundInput -> ApiRound
 *   DELETE /rounds/:id
 *
 * Routes that return 404 (not implemented yet) transparently fall back to local
 * data, so the UI keeps working while the backend is built out.
 */
import { COURSES } from '../../data/courses'
import type { Course, HoleScore, ProfilePatch, RegisterInput, Round, User } from '../../types'
import {
  toApiRound,
  toCourse,
  toRound,
  toUser,
  type ApiCourse,
  type ApiLoginResponse,
  type ApiRound,
  type ApiUser,
} from './backend'
import { API_URL, ApiError, USING_MOCK, decodeJwt, request, setTokenGetter, unwrapItem, unwrapList } from './http'
import { DEMO_CODE, DEMO_CREDENTIALS, local, randomHoleScore, wait } from './local'

export { ApiError, DEMO_CODE, DEMO_CREDENTIALS, USING_MOCK, randomHoleScore }

/** Result of creating an account: the email has to be verified before signing in. */
export interface RegisterResult {
  login: string
  email: string
  message: string
  /** False when an older backend signed the user straight in. */
  needsVerification: boolean
  user?: User
}

/** Turns a path like /api/videos/abc.mp4 into a URL the browser can load. */
export function mediaUrl(path: string) {
  if (/^https?:\/\//.test(path)) return path
  return `${API_URL ?? ''}${path.startsWith('/') ? '' : '/'}${path}`
}
export { UNAUTHORIZED_EVENT } from './http'
export const API_LABEL = API_URL ?? 'Local mock (localStorage)'

/* ---------------- Session ---------------- */

const SESSION_KEY = 'pinpoint.session'
interface Session {
  token: string
  user: User
}

function readSession(): Session | null {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return null
  try {
    const session = JSON.parse(raw) as Session
    const exp = decodeJwt(session.token)?.exp
    if (exp && exp * 1000 <= Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    localStorage.removeItem(SESSION_KEY)
    return null
  }
}

function writeSession(session: Session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

setTokenGetter(() => readSession()?.token ?? null)

function currentUser(): User {
  const s = readSession()
  if (!s) throw new ApiError('Your session has expired. Please sign in again.', 401)
  return s.user
}

/** Milliseconds until the token expires, or null if unknown. */
export function sessionExpiresIn(): number | null {
  const s = readSession()
  const exp = s && decodeJwt(s.token)?.exp
  return exp ? exp * 1000 - Date.now() : null
}

/* ---------------- Fallback helpers ---------------- */

const unavailable = new Set<string>()

/** Call the backend; if the route isn't implemented yet, use local data instead. */
async function withFallback<T>(feature: string, remote: () => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
  if (USING_MOCK || unavailable.has(feature)) return fallback()
  try {
    return await remote()
  } catch (e) {
    if (e instanceof ApiError && e.notImplemented) {
      console.info(`[PinPoint] Backend route for "${feature}" not available yet; using local data.`)
      unavailable.add(feature)
      return fallback()
    }
    throw e
  }
}

/** Whether a feature is currently served by the backend (vs. local fallback). */
export function isRemote(feature: 'courses' | 'rounds' | 'profile') {
  return !USING_MOCK && !unavailable.has(feature)
}

// The routes file mounts auth at /api/auth, while the README documents /api/login.
// Try the mounted path first, then the documented one, and remember what worked.
const AUTH_PATHS = ['/api/auth', '/api']
let authPrefix: string | null = null

type AuthEndpoint = 'login' | 'register' | 'verify-email' | 'resend-code' | 'forgot-password' | 'reset-password'

async function authRequest<T>(endpoint: AuthEndpoint, body: unknown): Promise<T> {
  const candidates = authPrefix ? [authPrefix] : AUTH_PATHS
  let lastError: unknown
  for (const prefix of candidates) {
    try {
      const res = await request<T>(`${prefix}/${endpoint}`, { method: 'POST', body, auth: false })
      authPrefix = prefix
      return res
    } catch (e) {
      lastError = e
      if (!(e instanceof ApiError && e.status === 404)) throw e
    }
  }
  throw lastError
}

/* ---------------- Courses cache ---------------- */

let coursesPromise: Promise<Course[]> | null = null
/** Courses seen in search results, so their pages open without another lookup. */
const seenCourses = new Map<string, Course>()

function mapCourses(list: ApiCourse[]) {
  return list.map(toCourse).filter((c): c is Course => c !== null)
}

/* ---------------- Public API ---------------- */

export const api = {
  /* ---- Auth ---- */

  async login(login: string, password: string): Promise<User> {
    if (USING_MOCK) {
      await wait()
      const user = local.login(login, password)
      writeSession({ token: `mock-${user.id}`, user })
      return user
    }
    const res = await authRequest<ApiLoginResponse>('login', { login: login.trim(), password })
    const base: ApiUser = res.user
    const id = String(base.id ?? base._id ?? decodeJwt(res.token)?.sub ?? '')
    const user = toUser({ ...base, id }, local.getProfileOverrides(id))
    writeSession({ token: res.token, user })
    return user
  },

  /**
   * Creates the account. The backend emails a 6-digit code and won't sign the user in
   * until it's entered (POST /auth/verify-email). Older backends without verification
   * are signed straight in.
   */
  async register(input: RegisterInput): Promise<RegisterResult> {
    const body = { ...input, login: input.login.trim(), email: input.email.trim() }
    if (USING_MOCK) {
      await wait()
      local.register(body)
      return {
        login: body.login,
        email: body.email,
        message: `Demo mode: no email is sent. Your code is ${DEMO_CODE}.`,
        needsVerification: true,
      }
    }
    const res = await authRequest<{ message: string; user?: ApiUser }>('register', body)
    if (res.user?.emailVerified === false) {
      return { login: body.login, email: body.email, message: res.message, needsVerification: true }
    }
    const user = await api.login(body.login, body.password)
    return { login: body.login, email: body.email, message: res.message, needsVerification: false, user }
  },

  /** Checks the 6-digit code from the sign-up email; on success the user is signed in. */
  async verifyEmail(login: string, code: string): Promise<User> {
    const body = { login: login.trim(), code: code.trim() }
    if (USING_MOCK) {
      await wait()
      const user = local.verify(body.login, body.code)
      writeSession({ token: `mock-${user.id}`, user })
      return user
    }
    const res = await authRequest<ApiLoginResponse>('verify-email', body)
    const id = String(res.user.id ?? res.user._id ?? decodeJwt(res.token)?.sub ?? '')
    const user = toUser({ ...res.user, id }, local.getProfileOverrides(id))
    writeSession({ token: res.token, user })
    return user
  },

  /** Emails a new verification code. Always answers the same way, whether or not the account exists. */
  async resendCode(login: string): Promise<string> {
    if (USING_MOCK) {
      await wait()
      return `Demo mode: no email is sent. Your code is still ${DEMO_CODE}.`
    }
    return (await authRequest<{ message: string }>('resend-code', { login: login.trim() })).message
  },

  /** Emails a 6-digit password reset code to the account's email. */
  async forgotPassword(login: string): Promise<string> {
    if (USING_MOCK) {
      await wait()
      return `Demo mode: no email is sent. Use the code ${DEMO_CODE}.`
    }
    return (await authRequest<{ message: string }>('forgot-password', { login: login.trim() })).message
  },

  /** Sets a new password with the code from the reset email. The user then signs in. */
  async resetPassword(login: string, code: string, password: string): Promise<string> {
    if (USING_MOCK) {
      await wait()
      local.resetPassword(login.trim(), code.trim(), password)
      return 'Password updated. You can sign in now.'
    }
    return (await authRequest<{ message: string }>('reset-password', { login: login.trim(), code: code.trim(), password })).message
  },

  /** Restores the stored session instantly; refreshMe() then updates it from the server. */
  async me(): Promise<User | null> {
    return readSession()?.user ?? null
  },

  /** Reloads the signed-in user (bag, phone, etc.) from GET /api/auth/me. Keeps the cached copy on failure. */
  async refreshMe(): Promise<User | null> {
    const session = readSession()
    if (!session || USING_MOCK) return session?.user ?? null
    try {
      const res = await request<unknown>('/api/auth/me')
      const fresh = toUser(unwrapItem<ApiUser>(res, 'user'), {
        ...local.getProfileOverrides(session.user.id),
        createdAt: session.user.createdAt,
      })
      const user = { ...fresh, id: fresh.id || session.user.id }
      writeSession({ ...session, user })
      return user
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return null
      return session.user
    }
  },

  logout() {
    localStorage.removeItem(SESSION_KEY)
  },

  /* ---- Users ---- */

  async updateProfile(patch: ProfilePatch): Promise<User> {
    const session = readSession()
    if (!session) throw new ApiError('Your session has expired. Please sign in again.', 401)
    const { homeCourseId, ...fields } = patch

    let user: User
    if (USING_MOCK) {
      await wait(150)
      user = local.updateMockUser(session.user.id, patch)
    } else {
      // Home course isn't in the backend's User schema, so it's always kept locally.
      local.setProfileOverrides(session.user.id, { homeCourseId })
      user = await withFallback(
        'profile',
        async () => {
          const res = await request<unknown>('/api/users/me', { method: 'PATCH', body: fields })
          return toUser(unwrapItem<ApiUser>(res, 'user'), { homeCourseId, createdAt: session.user.createdAt })
        },
        () => {
          local.setProfileOverrides(session.user.id, fields)
          return toUser(session.user, { ...session.user, ...patch })
        },
      )
    }
    writeSession({ ...session, user })
    return user
  },

  /* ---- Courses ---- */

  getCourses(): Promise<Course[]> {
    coursesPromise ??= withFallback(
      'courses',
      async () => mapCourses(unwrapList<ApiCourse>(await request('/api/courses'), 'courses')),
      () => COURSES,
    ).catch((e) => {
      coursesPromise = null // allow retry
      throw e
    })
    return coursesPromise
  },

  /** Courses near a point (uses the 2dsphere index on Course.location). */
  async getNearbyCourses(lat: number, lng: number, maxMiles = 50): Promise<Course[]> {
    return withFallback(
      'nearby',
      async () => {
        const qs = new URLSearchParams({ lat: String(lat), lng: String(lng), maxDistance: String(Math.round(maxMiles * 1609.34)) })
        return mapCourses(unwrapList<ApiCourse>(await request(`/api/courses/nearby?${qs}`), 'courses'))
      },
      () => api.getCourses(),
    )
  },

  /** Search by name (OpenStreetMap-backed on the server, nearest first when lat/lng are given). */
  async searchCourses(q: string, lat?: number, lng?: number): Promise<Course[]> {
    const query = q.trim()
    if (query.length < 2) return []
    return withFallback(
      'search',
      async () => {
        const qs = new URLSearchParams({ q: query })
        if (lat != null && lng != null) {
          qs.set('lat', String(lat))
          qs.set('lng', String(lng))
        }
        const list = mapCourses(unwrapList<ApiCourse>(await request(`/api/courses/search?${qs}`, { auth: false }), 'courses'))
        list.forEach((c) => seenCourses.set(c.id, c))
        return list
      },
      async () => {
        const all = await api.getCourses()
        const needle = query.toLowerCase()
        return all.filter((c) => `${c.name} ${c.city}`.toLowerCase().includes(needle))
      },
    )
  },

  async getCourse(id: string): Promise<Course | undefined> {
    const listed = (await api.getCourses()).find((c) => c.id === id) ?? seenCourses.get(id)
    if (listed || USING_MOCK || !/^[a-f0-9]{24}$/i.test(id)) return listed
    try {
      const course = toCourse(unwrapItem<ApiCourse>(await request(`/api/courses/${id}`, { auth: false }), 'course'))
      if (course) seenCourses.set(course.id, course)
      return course ?? undefined
    } catch {
      return undefined
    }
  },

  /* ---- Rounds ---- */

  async getRounds(): Promise<Round[]> {
    const user = currentUser()
    return withFallback(
      'rounds',
      async () =>
        unwrapList<ApiRound>(await request('/api/rounds'), 'rounds')
          .filter((r) => r.status !== 'in-progress' && r.score?.length)
          .map(toRound),
      async () => {
        if (USING_MOCK) await wait(150)
        return local.listRounds(user.id)
      },
    )
  },

  async getRound(id: string): Promise<Round> {
    const user = currentUser()
    return withFallback(
      'rounds',
      async () => toRound(unwrapItem<ApiRound>(await request(`/api/rounds/${encodeURIComponent(id)}`), 'round')),
      () => local.getRound(user.id, id),
    )
  },

  async createRound(course: Course, scores: HoleScore[], date: string): Promise<Round> {
    const user = currentUser()
    return withFallback(
      'rounds',
      async () => {
        const res = await request<unknown>('/api/rounds', { method: 'POST', body: toApiRound(course, scores, date, user.id) })
        return toRound(unwrapItem<ApiRound>(res, 'round'))
      },
      async () => {
        if (USING_MOCK) await wait()
        return local.addRound(user.id, course, scores, date)
      },
    )
  },

  async deleteRound(id: string): Promise<void> {
    const user = currentUser()
    await withFallback(
      'rounds',
      () => request<void>(`/api/rounds/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      () => local.deleteRound(user.id, id),
    )
  },

  /* ---- Health ---- */

  async health(): Promise<boolean> {
    if (USING_MOCK) return true
    try {
      const res = await request<{ status?: string }>('/api/health', { auth: false })
      return res?.status === 'ok'
    } catch {
      return false
    }
  },
}
