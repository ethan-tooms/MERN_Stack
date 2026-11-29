/**
 * Shapes returned by the Express/Mongoose backend (see backend/models) and
 * mappers to the frontend types in src/types.ts.
 */
import type { Course, Hole, HoleScore, Round, Shot, User } from '../../types'

export interface ApiUser {
  id?: string
  _id?: string
  login: string
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  bag?: string[]
  emailVerified?: boolean
  role?: string
}

export interface ApiLoginResponse {
  message: string
  token: string
  user: ApiUser
}

export interface ApiCourse {
  _id: string
  courseName: string
  address: string
  city?: string
  state?: string
  distanceMeters?: number
  location: { type: 'Point'; coordinates: number[] } // GeoJSON: [lng, lat]
  holes: { number: number; par: number; yards?: number; handicap?: number }[]
  rating?: number
  slope?: number
}

export interface ApiShot {
  _id?: string
  shotNumber: number
  club: string
  result: string
  location?: { lat: number; lng: number; accuracy?: number } | null
  videoUrl?: string | null
}

export interface ApiRoundHole {
  holeNumber: number
  par: number
  strokes: number | null
  putts: number | null
  shots?: ApiShot[]
}

export interface ApiRound {
  _id: string
  userId: string
  courseId: string | { _id: string }
  courseName: string
  date: string
  status: 'not-started' | 'in-progress' | 'completed'
  totalStrokes?: number
  totalPar?: number
  score: ApiRoundHole[]
}

export type ApiRoundInput = Omit<ApiRound, '_id' | 'userId' | 'score'> & {
  userId?: string
  score: { holeNumber: number; par: number; strokes: number; putts: number }[]
}

/* ---------------- Users ---------------- */

export function toUser(u: ApiUser, extra: Partial<User> = {}): User {
  const firstName = extra.firstName ?? u.firstName ?? ''
  const lastName = extra.lastName ?? u.lastName ?? ''
  return {
    id: String(u.id ?? u._id ?? ''),
    login: u.login,
    email: u.email ?? '',
    ...(u.phone !== undefined && { phone: u.phone }),
    ...(Array.isArray(u.bag) && { bag: u.bag }),
    ...(u.emailVerified !== undefined && { emailVerified: u.emailVerified }),
    ...extra,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`.trim() || u.login,
  }
}

/* ---------------- Courses ---------------- */

// Typical slots for par 3s and par 5s on a layout, used when the backend only
// stores an aggregate like `[{ number: 18, par: 72 }]`.
const PAR3_SLOTS = [2, 6, 11, 15, 7, 16, 4, 13, 0]
const PAR5_SLOTS = [3, 8, 12, 17, 0, 9, 5, 14]

function synthesizeHoles(count: number, totalPar: number): Hole[] {
  const pars = Array<number>(count).fill(4)
  let diff = totalPar - count * 4
  const par3 = PAR3_SLOTS.filter((i) => i < count)
  const par5 = PAR5_SLOTS.filter((i) => i < count)
  for (let k = 0; diff < 0 && k < par3.length; k++, diff++) pars[par3[k]] = 3
  for (let k = 0; diff > 0 && k < par5.length; k++, diff--) pars[par5[k]] = 5
  return pars.map((par, i) => ({ number: i + 1, par }))
}

function parseAddress(address: string) {
  const parts = address.split(',').map((p) => p.trim())
  if (parts.length >= 3) {
    return { city: parts[parts.length - 2], state: parts[parts.length - 1].split(/\s+/)[0] }
  }
  return { city: parts[0] ?? '', state: '' }
}

/** Returns null when the course can't be placed on the map (bad coordinates). */
export function toCourse(c: ApiCourse): Course | null {
  const [lng, lat] = c.location?.coordinates ?? []
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    console.warn(`[PinPoint] Skipping course "${c.courseName}": location.coordinates must be [lng, lat]`, c.location)
    return null
  }

  const raw = [...(c.holes ?? [])].sort((a, b) => a.number - b.number)
  let holes: Hole[]
  if (raw.length === 1 && raw[0].number > 1) {
    holes = synthesizeHoles(raw[0].number, raw[0].par)
  } else if (raw.length === 0) {
    holes = synthesizeHoles(18, 72)
  } else {
    holes = raw.map((h) => ({ number: h.number, par: h.par, yards: h.yards, handicap: h.handicap }))
  }

  return {
    id: String(c._id),
    name: c.courseName,
    address: c.address,
    ...parseAddress(c.address ?? ''),
    ...(c.city && { city: c.city }),
    ...(c.state && { state: c.state }),
    ...(c.distanceMeters != null && { distanceMeters: c.distanceMeters }),
    lat,
    lng,
    rating: c.rating,
    slope: c.slope,
    holes,
  }
}

/* ---------------- Rounds ---------------- */

function toShot(s: ApiShot): Shot {
  const loc = s.location
  return {
    shotNumber: s.shotNumber,
    club: s.club,
    result: s.result,
    location: loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) ? loc : null,
    videoUrl: s.videoUrl || null,
  }
}

export function toRound(r: ApiRound): Round {
  // Rounds ended early on the phone keep unplayed holes with strokes: null; leave those out.
  const holes = [...(r.score ?? [])]
    .filter((h) => h.strokes != null)
    .sort((a, b) => a.holeNumber - b.holeNumber)
  return {
    id: String(r._id),
    userId: String(r.userId),
    courseId: typeof r.courseId === 'object' ? String(r.courseId._id) : String(r.courseId),
    courseName: r.courseName,
    date: new Date(r.date).toISOString(),
    pars: holes.map((h) => h.par),
    scores: holes.map((h) => ({ strokes: h.strokes ?? 0, putts: h.putts ?? 0 })),
    holeNumbers: holes.map((h) => h.holeNumber),
    shots: holes.map((h) => (h.shots ?? []).map(toShot).sort((a, b) => a.shotNumber - b.shotNumber)),
  }
}

export function toApiRound(course: Course, scores: HoleScore[], date: string, userId?: string): ApiRoundInput {
  const score = course.holes.map((h, i) => ({
    holeNumber: h.number,
    par: h.par,
    strokes: scores[i].strokes,
    putts: scores[i].putts,
  }))
  return {
    userId,
    courseId: course.id,
    courseName: course.name,
    date,
    status: 'completed',
    totalStrokes: score.reduce((s, h) => s + h.strokes, 0),
    totalPar: score.reduce((s, h) => s + h.par, 0),
    score,
  }
}
