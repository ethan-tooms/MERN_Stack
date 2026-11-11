/**
 * SAMPLE DATA used until the backend routes are built.
 * Same shapes as the API (see src/api/types.ts), so screens switch to the real requests later
 * without changes. Courses are the 10 nearest to UCF found in OpenStreetMap; pars / yards come from
 * backend/seed/courses.js where it has the course, otherwise holes load when a round starts.
 */
import type { Club, Course, HoleScore, Round, User } from "@/api"

export const sampleCourses: Course[] = [
  {
    _id: "c1",
    osm: {
      type: "relation",
      id: 4053335
    },
    courseName: "Fairways Golf Club",
    city: "Orlando",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.2271,
        28.5729
      ]
    },
    holesStatus: "not-loaded",
    holes: [],
    distanceMeters: 4506
  },
  {
    _id: "c2",
    osm: {
      type: "relation",
      id: 4053235
    },
    courseName: "Twin Rivers Golf Club",
    city: "Oviedo",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.1762,
        28.6559
      ]
    },
    holesStatus: "complete",
    numberOfHoles: 18,
    par: 72,
    holes: [
      {
        number: 1,
        par: 4,
        yards: 405
      },
      {
        number: 2,
        par: 5,
        yards: 523
      },
      {
        number: 3,
        par: 3,
        yards: 178
      },
      {
        number: 4,
        par: 4,
        yards: 340
      },
      {
        number: 5,
        par: 4,
        yards: 409
      },
      {
        number: 6,
        par: 4,
        yards: 382
      },
      {
        number: 7,
        par: 3,
        yards: 168
      },
      {
        number: 8,
        par: 4,
        yards: 370
      },
      {
        number: 9,
        par: 5,
        yards: 522
      },
      {
        number: 10,
        par: 4,
        yards: 425
      },
      {
        number: 11,
        par: 4,
        yards: 346
      },
      {
        number: 12,
        par: 3,
        yards: 197
      },
      {
        number: 13,
        par: 5,
        yards: 544
      },
      {
        number: 14,
        par: 4,
        yards: 365
      },
      {
        number: 15,
        par: 3,
        yards: 176
      },
      {
        number: 16,
        par: 4,
        yards: 385
      },
      {
        number: 17,
        par: 5,
        yards: 529
      },
      {
        number: 18,
        par: 4,
        yards: 386
      }
    ],
    distanceMeters: 5633
  },
  {
    _id: "c3",
    osm: {
      type: "relation",
      id: 4054745
    },
    courseName: "Eastwood Golf Club",
    city: "Orlando",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.2106,
        28.5293
      ]
    },
    holesStatus: "not-loaded",
    holes: [],
    distanceMeters: 8369
  },
  {
    _id: "c4",
    osm: {
      type: "relation",
      id: 4446663
    },
    courseName: "Tuscawilla Country Club",
    city: "Winter Springs",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.2503,
        28.6719
      ]
    },
    holesStatus: "complete",
    numberOfHoles: 18,
    par: 72,
    holes: [
      {
        number: 1,
        par: 4,
        yards: 402
      },
      {
        number: 2,
        par: 5,
        yards: 544
      },
      {
        number: 3,
        par: 3,
        yards: 150
      },
      {
        number: 4,
        par: 4,
        yards: 402
      },
      {
        number: 5,
        par: 4,
        yards: 356
      },
      {
        number: 6,
        par: 3,
        yards: 190
      },
      {
        number: 7,
        par: 5,
        yards: 538
      },
      {
        number: 8,
        par: 4,
        yards: 418
      },
      {
        number: 9,
        par: 4,
        yards: 394
      },
      {
        number: 10,
        par: 4,
        yards: 407
      },
      {
        number: 11,
        par: 5,
        yards: 532
      },
      {
        number: 12,
        par: 4,
        yards: 380
      },
      {
        number: 13,
        par: 3,
        yards: 214
      },
      {
        number: 14,
        par: 4,
        yards: 408
      },
      {
        number: 15,
        par: 4,
        yards: 335
      },
      {
        number: 16,
        par: 3,
        yards: 198
      },
      {
        number: 17,
        par: 5,
        yards: 578
      },
      {
        number: 18,
        par: 4,
        yards: 405
      }
    ],
    distanceMeters: 9173
  },
  {
    _id: "c5",
    osm: {
      type: "relation",
      id: 4054746
    },
    courseName: "Stoneybrook Golf Course",
    city: "Orlando",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.1799,
        28.5121
      ]
    },
    holesStatus: "complete",
    numberOfHoles: 18,
    par: 72,
    holes: [
      {
        number: 1,
        par: 4,
        yards: 380
      },
      {
        number: 2,
        par: 4,
        yards: 425
      },
      {
        number: 3,
        par: 3,
        yards: 182
      },
      {
        number: 4,
        par: 5,
        yards: 559
      },
      {
        number: 5,
        par: 4,
        yards: 363
      },
      {
        number: 6,
        par: 3,
        yards: 196
      },
      {
        number: 7,
        par: 4,
        yards: 403
      },
      {
        number: 8,
        par: 5,
        yards: 551
      },
      {
        number: 9,
        par: 4,
        yards: 346
      },
      {
        number: 10,
        par: 4,
        yards: 390
      },
      {
        number: 11,
        par: 5,
        yards: 554
      },
      {
        number: 12,
        par: 3,
        yards: 177
      },
      {
        number: 13,
        par: 4,
        yards: 420
      },
      {
        number: 14,
        par: 5,
        yards: 525
      },
      {
        number: 15,
        par: 3,
        yards: 157
      },
      {
        number: 16,
        par: 4,
        yards: 445
      },
      {
        number: 17,
        par: 4,
        yards: 365
      },
      {
        number: 18,
        par: 4,
        yards: 404
      }
    ],
    distanceMeters: 9656
  },
  {
    _id: "c6",
    osm: {
      type: "relation",
      id: 2078044
    },
    courseName: "Rio Pinar Country Club",
    city: "Orlando",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.2557,
        28.5385
      ]
    },
    holesStatus: "not-loaded",
    holes: [],
    distanceMeters: 10461
  },
  {
    _id: "c7",
    osm: {
      type: "relation",
      id: 1188923
    },
    courseName: "Interlachen Country Club",
    city: "Winter Park",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.302,
        28.6211
      ]
    },
    holesStatus: "not-loaded",
    holes: [],
    distanceMeters: 11748
  },
  {
    _id: "c8",
    osm: {
      type: "relation",
      id: 2079073
    },
    courseName: "Ventura Country Club",
    city: "Orlando",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.293,
        28.4993
      ]
    },
    holesStatus: "not-loaded",
    holes: [],
    distanceMeters: 13840
  },
  {
    _id: "c9",
    osm: {
      type: "relation",
      id: 21310739
    },
    courseName: "Casselberry Golf Course",
    city: "Casselberry",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.3307,
        28.6806
      ]
    },
    holesStatus: "complete",
    numberOfHoles: 18,
    par: 69,
    holes: [
      {
        number: 1,
        par: 5,
        yards: 426
      },
      {
        number: 2,
        par: 4,
        yards: 262
      },
      {
        number: 3,
        par: 4,
        yards: 340
      },
      {
        number: 4,
        par: 4,
        yards: 334
      },
      {
        number: 5,
        par: 3,
        yards: 99
      },
      {
        number: 6,
        par: 5,
        yards: 474
      },
      {
        number: 7,
        par: 4,
        yards: 333
      },
      {
        number: 8,
        par: 3,
        yards: 151
      },
      {
        number: 9,
        par: 4,
        yards: 280
      },
      {
        number: 10,
        par: 4,
        yards: 241
      },
      {
        number: 11,
        par: 3,
        yards: 162
      },
      {
        number: 12,
        par: 4,
        yards: 301
      },
      {
        number: 13,
        par: 4,
        yards: 247
      },
      {
        number: 14,
        par: 4,
        yards: 324
      },
      {
        number: 15,
        par: 3,
        yards: 159
      },
      {
        number: 16,
        par: 4,
        yards: 248
      },
      {
        number: 17,
        par: 4,
        yards: 287
      },
      {
        number: 18,
        par: 3,
        yards: 127
      }
    ],
    distanceMeters: 14162
  },
  {
    _id: "c10",
    osm: {
      type: "relation",
      id: 5450239
    },
    courseName: "Winter Park Country Club Golf Course",
    city: "Winter Park",
    state: "FL",
    location: {
      type: "Point",
      coordinates: [
        -81.3485,
        28.6037
      ]
    },
    holesStatus: "complete",
    numberOfHoles: 9,
    par: 35,
    holes: [
      {
        number: 1,
        par: 4,
        yards: 241
      },
      {
        number: 2,
        par: 3,
        yards: 146
      },
      {
        number: 3,
        par: 5,
        yards: 430
      },
      {
        number: 4,
        par: 5,
        yards: 495
      },
      {
        number: 5,
        par: 4,
        yards: 354
      },
      {
        number: 6,
        par: 4,
        yards: 262
      },
      {
        number: 7,
        par: 3,
        yards: 179
      },
      {
        number: 8,
        par: 3,
        yards: 145
      },
      {
        number: 9,
        par: 4,
        yards: 228
      }
    ],
    distanceMeters: 14806
  }
]

/** A standard par-72 layout used when a course has no hole data yet. */
export const defaultPars = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5]

export const defaultBag: Club[] = ["Driver", "3W", "5W", "4H", "5i", "6i", "7i", "8i", "9i", "PW", "GW", "SW", "LW"]

export const sampleUser: User = {
  id: "u1",
  login: "alexmorgan",
  firstName: "Alex",
  lastName: "Morgan",
  email: "alex.morgan@email.com",
  phone: "",
  bag: defaultBag,
}

/** Builds a finished sample round: par on every hole plus the given extra strokes per hole. */
function sampleRound(id: string, course: Course, date: string, extra: number[], putts: number[]): Round {
  const pars = course.holes.length ? course.holes.map((h) => h.par) : defaultPars
  const score: HoleScore[] = pars.map((par, i) => ({
    holeNumber: i + 1,
    par,
    strokes: par + (extra[i] ?? 0),
    putts: putts[i] ?? 2,
    shots: [],
  }))
  score[0].shots = [
    { _id: id + "s1", shotNumber: 1, club: "Driver", result: "Draw", videoUrl: null, loggedAt: date },
    { _id: id + "s2", shotNumber: 2, club: "8i", result: "Pure", videoUrl: null, loggedAt: date },
  ]
  const totalStrokes = score.reduce((t, h) => t + (h.strokes ?? 0), 0)
  return {
    _id: id,
    userId: "u1",
    courseId: course._id,
    courseName: course.courseName,
    status: "completed",
    startedAt: date,
    finishedAt: date,
    date,
    totalStrokes,
    totalPutts: score.reduce((t, h) => t + (h.putts ?? 0), 0),
    totalPar: pars.reduce((t, p) => t + p, 0),
    holesPlayed: score.length,
    score,
  }
}

const byName = (n: string) => sampleCourses.find((c) => c.courseName.startsWith(n))!

export const sampleRounds: Round[] = [
  sampleRound("r3", byName("Tuscawilla"), "2026-11-01T14:00:00.000Z",
    [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], [2, 1, 2, 2, 1, 2, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 2]),
  sampleRound("r2", byName("Twin Rivers"), "2026-10-18T13:30:00.000Z",
    [1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1], [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]),
  sampleRound("r1", byName("Tuscawilla"), "2026-10-04T15:10:00.000Z",
    [2, 1, 1, 1, 0, 1, 1, 1, 2, 1, 1, 0, 1, 1, 2, 0, 1, 1], [2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 2, 2, 2]),
]
