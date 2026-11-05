/**
 * PinPoint API client.
 *
 * Set VITE_API_URL (e.g. https://mern.pinpointgolf.xyz or http://localhost:5000)
 * to talk to the Express backend. Without it, the app runs on a local mock.
 *
 * Backend routes used (all under /api):
 *   POST   /auth/login  (falls back to /login)     { login, password } -> { token, user }
 *   POST   /auth/register (falls back to /register) { firstName, lastName, login, password, email } -> 201
 *   PATCH  /users/me                               { firstName, lastName, email } -> { user }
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
import { DEMO_CREDENTIALS, local, randomHoleScore, wait } from './local'

export { ApiError, DEMO_CREDENTIALS, USING_MOCK, randomHoleScore }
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

async function authRequest<T>(endpoint: 'login' | 'register', body: unknown): Promise<T> {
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

  /** Registers, then signs in (the backend's register route doesn't return a token). */
  async register(input: RegisterInput): Promise<User> {
    const body = { ...input, login: input.login.trim(), email: input.email.trim() }
    if (USING_MOCK) {
      await wait()
      const user = local.register(body)
      writeSession({ token: `mock-${user.id}`, user })
      return user
    }
    await authRequest<{ message: string }>('register', body)
    return api.login(body.login, body.password)
  },

  /** Restores the stored session (there's no /me route yet, so the user is cached). */
  async me(): Promise<User | null> {
    return readSession()?.user ?? null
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

  async getCourse(id: string): Promise<Course | undefined> {
    return (await api.getCourses()).find((c) => c.id === id)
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
