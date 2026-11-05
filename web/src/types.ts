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
}

export interface HoleScore {
  strokes: number
  putts: number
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

export type ProfilePatch = Partial<Pick<User, 'firstName' | 'lastName' | 'email' | 'homeCourseId'>>

export interface ActiveRound {
  courseId: string
  startedAt: string
  current: number
  scores: (HoleScore | null)[]
}
