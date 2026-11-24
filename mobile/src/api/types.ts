/**
 * Shapes sent to and returned by the PinPoint API.
 * Kept in sync with docs/API_REQUESTS.md ("Data shapes").
 */

export type ShotResult = 'Pure' | 'Fade' | 'Draw' | 'Fat' | 'Thin'

export const ALL_CLUBS = [
  'Driver', '3W', '5W', '7W', '3H', '4H', '5H',
  '3i', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW',
] as const
export type Club = (typeof ALL_CLUBS)[number]

export interface User {
  id: string
  login: string
  firstName: string
  lastName: string
  email: string
  /** Always "(xxx) xxx-xxxx" or "" */
  phone: string
  /** The user's clubs in bag order, 1–14 */
  bag: Club[]
}

export interface AuthResponse {
  message: string
  token: string
  user: User
}

export interface RegisterInput {
  firstName: string
  lastName: string
  login: string
  email: string
  password: string
}

export type ProfileUpdate = Partial<Pick<User, 'firstName' | 'lastName' | 'email' | 'phone' | 'bag'>>

export interface CourseHole {
  number: number
  par: number
  yards?: number
}

/** not-loaded: only name + location known yet. Holes load on GET /api/courses/:id or start round. */
export type HolesStatus = 'not-loaded' | 'complete' | 'partial' | 'none'

/** A golf course found in OpenStreetMap and cached by the backend. */
export interface Course {
  _id: string
  osm: { type: 'node' | 'way' | 'relation'; id: number }
  courseName: string
  address?: string
  city?: string
  state?: string
  website?: string
  /** GeoJSON point (center of the course outline), coordinates are [lng, lat] */
  location: { type: 'Point'; coordinates: [number, number] }
  holesStatus: HolesStatus
  numberOfHoles?: number
  par?: number
  holes: CourseHole[]
  /** Only in nearby / search results: distance from the lat / lng sent */
  distanceMeters?: number
}

export interface GeoLocation {
  lat: number
  lng: number
  /** meters */
  accuracy: number
}

export interface Shot {
  _id: string
  shotNumber: number
  club: Club
  result: ShotResult
  /** Where the shot finished (logged at the ball) */
  location?: GeoLocation | null
  videoUrl: string | null
  loggedAt: string
}

export interface HoleScore {
  holeNumber: number
  par: number
  /** true when OpenStreetMap had no par for this hole (it starts at 4) */
  parEstimated?: boolean
  strokes: number | null
  putts: number | null
  shots: Shot[]
}

export type RoundStatus = 'in-progress' | 'completed'

export interface Round {
  _id: string
  userId: string
  courseId: string
  courseName: string
  status: RoundStatus
  startedAt: string
  finishedAt: string | null
  date: string
  totalStrokes: number
  totalPutts: number
  totalPar: number
  holesPlayed: number
  score: HoleScore[]
}

export interface NewShot {
  club: Club
  result: ShotResult
  location?: GeoLocation
}

/** A video file to upload. In React Native: { uri, name, type } from the camera / compressor. */
export interface VideoFile {
  uri: string
  name: string
  type: 'video/mp4' | 'video/quicktime'
}
