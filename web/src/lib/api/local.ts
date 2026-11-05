/**
 * localStorage-backed store. Used for:
 *  - full offline/demo mode when VITE_API_URL is not set
 *  - fallback for backend routes that aren't implemented yet (404)
 */
import { COURSES } from '../../data/courses'
import type { Course, HoleScore, ProfilePatch, RegisterInput, Round, User } from '../../types'
import { toUser } from './backend'

const DB_KEY = 'pinpoint.db.v2'
const PROFILE_KEY = (id: string) => `pinpoint.profile.${id}`

type StoredUser = User & { password: string }
interface LocalDb {
  users: StoredUser[]
  rounds: Round[]
}

export const DEMO_CREDENTIALS = { login: 'demo', password: 'pinpoint' }

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Random-but-plausible hole scores. Lower skill = better golfer. */
export function randomHoleScore(par: number, skill: number, rand: () => number = Math.random): HoleScore {
  const r = rand()
  let diff: number
  if (r < 0.03) diff = -1
  else if (r < 0.03 + (0.45 - skill * 0.25)) diff = 0
  else if (r < 0.8 - skill * 0.1) diff = 1
  else if (r < 0.95) diff = 2
  else diff = 3
  const strokes = Math.max(1, par + diff)
  const pr = rand()
  const putts = Math.min(Math.max(strokes - 1, 0), pr < 0.15 ? 1 : pr < 0.8 ? 2 : 3)
  return { strokes, putts }
}

function seedDemoRounds(userId: string): Round[] {
  const plan = ['oak-hollow', 'pine-ridge', 'cypress-lakes', 'oak-hollow', 'lakeside-palms', 'heron-bay']
  const now = Date.now()
  return plan.map((courseId, i) => {
    const course = COURSES.find((c) => c.id === courseId)!
    const rand = rng(42 + i * 7)
    const skill = 0.3 + i * 0.12 // older rounds are worse, showing improvement
    return {
      id: `demo-${i}`,
      userId,
      courseId,
      courseName: course.name,
      date: new Date(now - (i * 11 + 3) * 86400000).toISOString(),
      pars: course.holes.map((h) => h.par),
      scores: course.holes.map((h) => randomHoleScore(h.par, skill, rand)),
    }
  })
}

function load(): LocalDb {
  const raw = localStorage.getItem(DB_KEY)
  if (raw) return JSON.parse(raw)
  const demo: StoredUser = {
    ...toUser({ id: 'u-demo', login: DEMO_CREDENTIALS.login, firstName: 'Jordan', lastName: 'Rivera', email: 'demo@pinpoint.golf' }),
    homeCourseId: 'oak-hollow',
    createdAt: new Date(Date.now() - 90 * 86400000).toISOString(),
    password: DEMO_CREDENTIALS.password,
  }
  const db: LocalDb = { users: [demo], rounds: seedDemoRounds(demo.id) }
  save(db)
  return db
}

function save(db: LocalDb) {
  localStorage.setItem(DB_KEY, JSON.stringify(db))
}

const uid = () => Math.random().toString(36).slice(2, 10)
const strip = ({ password: _p, ...u }: StoredUser): User => u
export const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms))

export const local = {
  /* ---- auth (mock mode only) ---- */
  login(login: string, password: string): User {
    const user = load().users.find((u) => u.login.toLowerCase() === login.trim().toLowerCase())
    if (!user || user.password !== password) throw new Error('Invalid login or password')
    return strip(user)
  },

  register(input: RegisterInput): User {
    const db = load()
    if (db.users.some((u) => u.login.toLowerCase() === input.login.trim().toLowerCase())) {
      throw new Error('Login already exists')
    }
    const user: StoredUser = {
      ...toUser({ id: uid(), login: input.login.trim(), firstName: input.firstName, lastName: input.lastName, email: input.email }),
      createdAt: new Date().toISOString(),
      password: input.password,
    }
    db.users.push(user)
    save(db)
    return strip(user)
  },

  /* ---- profile ---- */
  updateMockUser(id: string, patch: ProfilePatch): User {
    const db = load()
    const user = db.users.find((u) => u.id === id)
    if (!user) throw new Error('User not found')
    Object.assign(user, patch)
    Object.assign(user, toUser(user, { ...user }))
    save(db)
    return strip(user)
  },

  /** Profile fields the backend can't store yet (e.g. home course). */
  getProfileOverrides(id: string): ProfilePatch {
    const raw = localStorage.getItem(PROFILE_KEY(id))
    return raw ? JSON.parse(raw) : {}
  },
  setProfileOverrides(id: string, patch: ProfilePatch) {
    localStorage.setItem(PROFILE_KEY(id), JSON.stringify({ ...local.getProfileOverrides(id), ...patch }))
  },

  /* ---- rounds ---- */
  listRounds(userId: string): Round[] {
    return load().rounds.filter((r) => r.userId === userId)
  },
  getRound(userId: string, id: string): Round {
    const round = local.listRounds(userId).find((r) => r.id === id)
    if (!round) throw new Error('Round not found')
    return round
  },
  addRound(userId: string, course: Course, scores: HoleScore[], date: string): Round {
    const db = load()
    const round: Round = {
      id: uid(),
      userId,
      courseId: course.id,
      courseName: course.name,
      date,
      pars: course.holes.map((h) => h.par),
      scores,
    }
    db.rounds.push(round)
    save(db)
    return round
  },
  deleteRound(userId: string, id: string) {
    const db = load()
    db.rounds = db.rounds.filter((r) => !(r.userId === userId && r.id === id))
    save(db)
  },
}
