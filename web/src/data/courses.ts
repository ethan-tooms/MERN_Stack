import type { Course, Hole } from '../types'

/** Sample location near UCF, used when device location is unavailable. */
export const SAMPLE_LOCATION = { lat: 28.6024, lng: -81.2001 }

function buildHoles(pars: number[], yards: number[], hcp: number[]): Hole[] {
  return pars.map((par, i) => ({ number: i + 1, par, yards: yards[i], handicap: hcp[i] }))
}

const HCP_A = [2, 10, 16, 6, 12, 4, 18, 8, 14, 3, 15, 9, 7, 11, 1, 17, 5, 13]
const HCP_B = [7, 3, 15, 1, 11, 17, 5, 13, 9, 4, 12, 18, 2, 8, 16, 6, 10, 14]

// Mock data; replace with GET /api/courses once the backend is ready.
export const COURSES: Course[] = [
  {
    id: 'oak-hollow',
    name: 'Oak Hollow Golf Club',
    city: 'Orlando',
    state: 'FL',
    lat: 28.585,
    lng: -81.214,
    rating: 71.8,
    slope: 128,
    holes: buildHoles(
      [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4],
      [357, 389, 162, 512, 402, 375, 148, 410, 528, 366, 171, 395, 541, 380, 421, 155, 498, 364],
      HCP_A,
    ),
  },
  {
    id: 'cypress-lakes',
    name: 'Cypress Lakes Links',
    city: 'Oviedo',
    state: 'FL',
    lat: 28.6492,
    lng: -81.2312,
    rating: 72.1,
    slope: 131,
    holes: buildHoles(
      [4, 5, 4, 3, 4, 4, 5, 3, 4, 4, 4, 3, 5, 4, 3, 4, 5, 4],
      [372, 515, 398, 175, 410, 362, 530, 158, 401, 388, 415, 168, 545, 377, 142, 396, 512, 421],
      HCP_B,
    ),
  },
  {
    id: 'pine-ridge',
    name: 'Pine Ridge Municipal',
    city: 'Winter Park',
    state: 'FL',
    lat: 28.6,
    lng: -81.339,
    rating: 70.9,
    slope: 124,
    holes: buildHoles(
      [4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 5, 3, 4, 4, 3, 4, 5, 4],
      [380, 165, 392, 520, 366, 152, 405, 535, 371, 402, 525, 177, 359, 412, 148, 383, 518, 413],
      HCP_A,
    ),
  },
  {
    id: 'lakeside-palms',
    name: 'Lakeside Palms Country Club',
    city: 'Orlando',
    state: 'FL',
    lat: 28.5185,
    lng: -81.276,
    rating: 72.4,
    slope: 133,
    holes: buildHoles(
      [4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 3, 4, 4, 5, 4, 3, 4, 5],
      [368, 401, 509, 170, 385, 412, 149, 522, 377, 391, 160, 403, 366, 540, 398, 171, 377, 544],
      HCP_B,
    ),
  },
  {
    id: 'sawgrass-creek',
    name: 'Sawgrass Creek Golf Course',
    city: 'Sanford',
    state: 'FL',
    lat: 28.789,
    lng: -81.276,
    rating: 71.2,
    slope: 126,
    holes: buildHoles(
      [5, 4, 4, 3, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5],
      [505, 377, 390, 164, 402, 355, 410, 158, 519, 371, 398, 146, 530, 365, 417, 169, 383, 501],
      HCP_A,
    ),
  },
  {
    id: 'heron-bay',
    name: 'Heron Bay Golf Course',
    city: 'Winter Springs',
    state: 'FL',
    lat: 28.6795,
    lng: -81.2665,
    rating: 69.8,
    slope: 119,
    holes: buildHoles(
      [4, 3, 4, 4, 5, 4, 3, 4, 4, 4, 4, 5, 3, 4, 4, 5, 3, 4],
      [345, 142, 362, 378, 488, 351, 155, 369, 340, 358, 372, 495, 138, 364, 349, 502, 151, 377],
      HCP_B,
    ),
  },
]

export const coursePar = (c: Course) => c.holes.reduce((s, h) => s + h.par, 0)
/** Total yardage, or null when the course data has no yardages. */
export const courseYards = (c: Course) =>
  c.holes.every((h) => h.yards != null) ? c.holes.reduce((s, h) => s + (h.yards ?? 0), 0) : null

/** "Orlando, FL · 18 holes · Par 72 · 6,574 yds", skipping unknown parts. */
export function courseSummary(c: Course) {
  const yards = courseYards(c)
  return [
    [c.city, c.state].filter(Boolean).join(', '),
    `${c.holes.length} holes`,
    `Par ${coursePar(c)}`,
    yards ? `${yards.toLocaleString()} yds` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function distanceMiles(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 3958.8
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
