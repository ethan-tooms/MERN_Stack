/**
 * localStorage-backed store. Used for:
 *  - full offline/demo mode when VITE_API_URL is not set
 *  - fallback for backend routes that aren't implemented yet (404)
 */
import { COURSES } from '../../data/courses'
import type { Course, HoleScore, ProfilePatch, RegisterInput, Round, Shot, User } from '../../types'
import { DEFAULT_BAG } from '../../types'
import { toUser } from './backend'
import { ApiError } from './http'

const DB_KEY = 'pinpoint.db.v5'
const PROFILE_KEY = (id: string) => `pinpoint.profile.${id}`

type StoredUser = User & { password: string }
interface LocalDb {
  users: StoredUser[]
  rounds: Round[]
}

export const DEMO_CREDENTIALS = { login: 'demo', password: 'pinpoint' }
/** In demo mode no email is sent: every verification and reset code is this one. */
export const DEMO_CODE = '123456'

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

/* ---------- Demo shots (what the phone app logs: club, result, GPS where the ball stopped) ---------- */

const CARRY: [string, number][] = [
  ['Driver', 232], ['3W', 212], ['5W', 198], ['4H', 186], ['5i', 175], ['6i', 164], ['7i', 152],
  ['8i', 140], ['9i', 128], ['PW', 114], ['GW', 98], ['SW', 78], ['LW', 55],
]
const RESULT_EFFECT: Record<string, { dist: number; side: number }> = {
  Pure: { dist: 1, side: 0 },
  Draw: { dist: 1.03, side: -9 },
  Fade: { dist: 0.96, side: 9 },
  Thin: { dist: 0.88, side: 0 },
  Fat: { dist: 0.72, side: 0 },
}
const YD = 0.9144 // metres per yard

function pickResult(rand: () => number, skill: number) {
  const r = rand()
  if (r < 0.42 - skill * 0.15) return 'Pure'
  if (r < 0.62 - skill * 0.1) return 'Fade'
  if (r < 0.8) return 'Draw'
  if (r < 0.91) return 'Thin'
  return 'Fat'
}

/** Moves a point `metres` along `bearing` (radians, 0 = north) plus a sideways offset. */
function move(p: { lat: number; lng: number }, bearing: number, metres: number, sideways = 0) {
  const north = metres * Math.cos(bearing) - sideways * Math.sin(bearing)
  const east = metres * Math.sin(bearing) + sideways * Math.cos(bearing)
  return {
    lat: +(p.lat + north / 111_320).toFixed(6),
    lng: +(p.lng + east / (111_320 * Math.cos((p.lat * Math.PI) / 180))).toFixed(6),
  }
}

function demoShots(course: Course, holeIndex: number, score: HoleScore, skill: number, rand: () => number): Shot[] {
  const hole = course.holes[holeIndex]
  const full = Math.max(1, score.strokes - score.putts)
  const length = hole.yards ?? (hole.par === 3 ? 165 : hole.par === 4 ? 380 : 520)
  const bearing = ((holeIndex * 47) % 360) * (Math.PI / 180)
  const tee = move({ lat: course.lat, lng: course.lng }, (holeIndex * 20 * Math.PI) / 180, 350 + (holeIndex % 3) * 120)
  const shots: Shot[] = []
  let travelled = 0
  for (let n = 1; n <= full; n++) {
    const remaining = Math.max(10, length - travelled)
    const left = full - n + 1
    const result = pickResult(rand, skill)
    const fx = RESULT_EFFECT[result]
    // Plan this shot: share what's left between the full shots still to play.
    // The last full shot aims to finish on the green.
    const target = left === 1 ? remaining - 3 - rand() * 6 : remaining / left + 15
    // Driver off the tee on long holes; from the fairway the longest club is the 3 wood.
    const choices = n === 1 ? CARRY : CARRY.slice(1)
    const entry =
      n === 1 && hole.par > 3 && length > 280
        ? CARRY[0]
        : choices.reduce((best, c) => (Math.abs(c[1] - target) < Math.abs(best[1] - target) ? c : best))
    // A club never goes much past its normal carry, however far the green is.
    let dist = Math.min(target, entry[1]) * fx.dist * (0.95 + rand() * 0.1)
    dist = Math.max(4, Math.min(dist, entry[1] * 1.08, remaining + 6))
    travelled += dist
    const location = move(tee, bearing, travelled * YD, (fx.side + (rand() - 0.5) * 10) * YD)
    shots.push({ shotNumber: n, club: entry[0], result, location: { ...location, accuracy: 5 }, videoUrl: null })
  }
  return shots
}

function seedDemoRounds(userId: string): Round[] {
  const plan = ['oak-hollow', 'pine-ridge', 'cypress-lakes', 'oak-hollow', 'lakeside-palms', 'heron-bay']
  const now = Date.now()
  return plan.map((courseId, i) => {
    const course = COURSES.find((c) => c.id === courseId)!
    const rand = rng(42 + i * 7)
    const skill = 0.3 + i * 0.12 // older rounds are worse, showing improvement
    const scores = course.holes.map((h) => randomHoleScore(h.par, skill, rand))
    // Rounds played with the phone app carry their shots; the oldest two were scored on the web.
    const withShots = i < 4
    return {
      id: `demo-${i}`,
      userId,
      courseId,
      courseName: course.name,
      date: new Date(now - (i * 11 + 3) * 86400000).toISOString(),
      pars: course.holes.map((h) => h.par),
      scores,
      holeNumbers: course.holes.map((h) => h.number),
      shots: course.holes.map((_, h) => (withShots ? demoShots(course, h, scores[h], skill, rand) : [])),
    }
  })
}

function load(): LocalDb {
  const raw = localStorage.getItem(DB_KEY)
  if (raw) return JSON.parse(raw)
  const demo: StoredUser = {
    ...toUser({ id: 'u-demo', login: DEMO_CREDENTIALS.login, firstName: 'Jordan', lastName: 'Rivera', email: 'demo@pinpoint.golf' }),
    phone: '(407) 555-0100',
    bag: [...DEFAULT_BAG],
    emailVerified: true,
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
const findUser = (db: LocalDb, login: string) => db.users.find((u) => u.login.toLowerCase() === login.trim().toLowerCase())
const BAD_CODE = 'That code is wrong or has expired. You can ask for a new one.'

export const local = {
  /* ---- auth (mock mode only) ---- */
  login(login: string, password: string): User {
    const user = findUser(load(), login)
    if (!user || user.password !== password) throw new ApiError('Invalid login or password', 401)
    if (user.emailVerified === false) throw new ApiError('Please verify your email before logging in.', 403)
    return strip(user)
  },

  register(input: RegisterInput): User {
    const db = load()
    if (findUser(db, input.login)) throw new ApiError('Login already exists', 409)
    const user: StoredUser = {
      ...toUser({ id: uid(), login: input.login.trim(), firstName: input.firstName, lastName: input.lastName, email: input.email }),
      bag: [...DEFAULT_BAG],
      emailVerified: false,
      createdAt: new Date().toISOString(),
      password: input.password,
    }
    db.users.push(user)
    save(db)
    return strip(user)
  },

  verify(login: string, code: string): User {
    const db = load()
    const user = findUser(db, login)
    if (!user || code !== DEMO_CODE) throw new ApiError(BAD_CODE, 400)
    if (user.emailVerified) throw new ApiError('This email is already verified. You can log in.', 400)
    user.emailVerified = true
    save(db)
    return strip(user)
  },

  resetPassword(login: string, code: string, password: string) {
    const db = load()
    const user = findUser(db, login)
    if (!user || code !== DEMO_CODE) throw new ApiError(BAD_CODE, 400)
    user.password = password
    user.emailVerified = true
    save(db)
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
      holeNumbers: course.holes.map((h) => h.number),
      shots: course.holes.map(() => []),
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
