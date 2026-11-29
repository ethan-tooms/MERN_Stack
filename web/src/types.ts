export interface Hole {
  number: number
  par: number
  /** Not stored by the backend yet */
  yards?: number
  /** Not stored by the backend yet */
  handicap?: number
}

export interface Course {
  id: string
  name: string
  address?: string
  city: string
  state: string
  lat: number
  lng: number
  rating?: number
  slope?: number
  holes: Hole[]
  /** Straight-line distance from the search point, when the backend sends it. */
  distanceMeters?: number
}

export interface HoleScore {
  strokes: number
  putts: number
}

/** The clubs the backend accepts (backend/models/Round.js). */
export const CLUBS = ['Driver', '3W', '5W', '7W', '3H', '4H', '5H', '3i', '4i', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW'] as const
export type Club = (typeof CLUBS)[number]
export const SHOT_RESULTS = ['Pure', 'Fade', 'Draw', 'Fat', 'Thin'] as const
export type ShotResult = (typeof SHOT_RESULTS)[number]
/** Same default bag as the phone app. */
export const DEFAULT_BAG: string[] = ['Driver', '3W', '5W', '4H', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW']
export const MAX_BAG = 14

/** One full swing logged in the PinPoint phone app (putts are counted separately). */
export interface Shot {
  shotNumber: number
  club: string
  result: string
  /** Where the ball finished, from the phone's GPS when the shot was logged. */
  location: { lat: number; lng: number; accuracy?: number } | null
  /** Path or URL of the swing video, if one was recorded. */
  videoUrl: string | null
}

export interface Round {
  id: string
  userId: string
  courseId: string
  courseName: string
  /** ISO date string */
  date: string
  pars: number[]
  scores: HoleScore[]
  /** Hole numbers matching pars/scores (1-based). */
  holeNumbers?: number[]
  /** Shots logged per hole on the phone, aligned with scores. Empty for rounds scored on the web. */
  shots?: Shot[][]
}

export interface User {
  id: string
  /** Username used to sign in (backend field `login`) */
  login: string
  firstName: string
  lastName: string
  /** Display name derived from first/last name */
  name: string
  email: string
  phone?: string
  /** Clubs in the player's bag, in order (1 to 14). */
  bag?: string[]
  /** False until the 6-digit code from the sign-up email is entered. */
  emailVerified?: boolean
  homeCourseId?: string
  createdAt?: string
}

export interface RegisterInput {
  firstName: string
  lastName: string
  login: string
  email: string
  password: string
}

export type ProfilePatch = Partial<Pick<User, 'firstName' | 'lastName' | 'email' | 'phone' | 'bag' | 'homeCourseId'>>

export interface ActiveRound {
  courseId: string
  startedAt: string
  current: number
  scores: (HoleScore | null)[]
}
