# PinPoint data model (MongoDB)

Database `pinpoint`, three collections, defined in `backend/models/`.
Holes, hole scores and swings are **embedded** arrays, not separate collections.

```mermaid
erDiagram
  USERS ||--o{ ROUNDS : "userId"
  COURSES ||--o{ ROUNDS : "courseId"
  COURSES ||--|{ COURSE_HOLE : "holes[] embedded"
  ROUNDS ||--o{ ROUND_HOLE : "score[] embedded"
  ROUND_HOLE ||--o{ SWING : "swing[] embedded"
  USERS {
    ObjectId _id PK
    string login "required, unique"
    string password "bcrypt hash"
    string firstName
    string lastName
    string email
    string phone
    number handicap "default 0, never set"
    string role "default user"
  }
  COURSES {
    ObjectId _id PK
    string courseName "required"
    string address "required"
    GeoJSON location "Point [lng, lat] + 2dsphere index"
    number numberOfHoles
    number par
  }
  COURSE_HOLE {
    number number
    number par
    number yards
  }
  ROUNDS {
    ObjectId _id PK
    ObjectId userId FK "required, indexed"
    ObjectId courseId FK "required, indexed"
    string courseName "copied from course"
    Date date "default now"
    string status "not-started | in-progress | completed"
    number totalStrokes
    number totalPar
  }
  ROUND_HOLE {
    number holeNumber
    number par
  }
  SWING {
    string club
    string swingType "stroke | putt"
    string video "file path"
  }
```

## What's in the database today

| Collection | Data | Routes |
| --- | --- | --- |
| `users` | Seed users `johnaedo` and `test` (password `COP4331`) from `mongo-init.js`, plus anyone who registered | register, login, me, update profile |
| `courses` | 8 Orlando-area courses typed in by hand in `seed/courses.js`. **Being replaced:** courses will come from OpenStreetMap and be cached here as people find them (gap 11). | list, search, nearby, get one |
| `rounds` | Model exists, but **no routes write to it**, so it's empty | none |

## Gaps found so far (from the finalized screens)

| # | Where | Problem | Needed by |
| --- | --- | --- | --- |
| 1 | `rounds.score[]` | No `strokes` or `putts` field. The web app already sends them, and Mongoose silently drops unknown fields, so they would never be saved. | Scoring, Shot logger, Stats |
| 2 | `rounds.score[].swing[]` | Holds club, type and video only. The shot logger also records a **result** (Pure / Fade / Draw / Fat / Thin). Each shot also saves the phone's GPS `location` (`{ lat, lng, accuracy }` in meters), captured silently when the shot is logged. Shots are logged **at the ball**, so a shot's location is where it finished. `video` should hold the **URL** of the uploaded clip (compressed on the phone to 720p, max 10 s); the file itself lives on disk or in cloud storage, not in MongoDB. Upload route needs `multer`. | Shot logger |
| 3 | `rounds` | No `startedAt` / `finishedAt` (the round timer). (Tees dropped: the tee sheet was removed.) | Scoring |
| 4 | `rounds.score[]` | No fairway hit / GIR fields needed: **GIR** is calculated from strokes, putts and par; **fairway hit** = shot 1's saved location (where the tee shot finished) inside the OSM fairway outline (once imported). | Stats |
| 5 | `courses` | Tees, green coordinates and rating / slope are not needed (tee sheet, yardage panel and handicap removed). | n/a |
| 6 | `users.handicap` | Not used: the handicap card was removed from Stats. Can stay at its default or be dropped. | n/a |
| 7 | `users` | No `createdAt` (no timestamps). | Profile ("member since") |
| 8 | Login | Logs in by `login` (username). The design now uses a username too, so no change is needed. | n/a |
| 9 | `users` | No `bag` (the user's clubs in bag order, max 14, e.g. `["Driver", "3W", "7i", ...]`). Edited on Profile; the Shot logger's club chips come from it. Add to `PATCH /api/users/me`'s allowed fields and to the `me` / login responses. | Shot logger, Profile |
| 10 | `users.phone` | Saved by the app as `(xxx) xxx-xxxx`. The seed users use `111-111-1111` style; the API should accept the new format (and could validate it). | Profile |
| 11 | `courses` | Courses come from **OpenStreetMap** instead of the seed file. Add `osm: { type, id }` (unique index), `city`, `state`, `website`, `holesStatus` (`not-loaded` / `complete` / `partial` / `none`), `holesFetchedAt`, `fetchedAt`. `address` is no longer required (OSM often lacks it). Add an `areaLookups` collection (rounded lat/lng + date) so an area isn't re-queried for 30 days. Details: API_REQUESTS.md, "Courses from OpenStreetMap". | Courses, Live Scoring |
| 12 | `rounds.score[]` | Add `parEstimated: true` for holes OpenStreetMap has no par for (they start at par 4). | Live Scoring |

Gaps 1–3 and 11 block live scoring. 4–7 can wait or be cut, depending on the remaining screen decisions.

## Courses from OpenStreetMap

There is no hand-made course list any more. The backend finds courses in OpenStreetMap and caches them in
`courses`:

| When | Source | What gets saved |
| --- | --- | --- |
| Courses screen opens (10 nearest) | Overpass: named `leisure=golf_course` around the user | name, OSM id, center point, address parts, website; `holesStatus: "not-loaded"` |
| User types in the search box | Photon (OpenStreetMap search, filtered to golf courses) | same as above |
| A course is opened or a round starts | Overpass: `golf=hole` lines inside the course outline | `holes[]` with par and yards (line length), `numberOfHoles`, `par`, `holesStatus` |

`rounds.courseId` still points at the cached course's `_id`, so rounds, Stats and the Courses badges work
the same way. Full queries, caching rules and test results: [API_REQUESTS.md](API_REQUESTS.md#courses-from-openstreetmap).

`seed/courses.js` can stay as test data for the automated tests and local development without internet.
Its Tuscawilla location is 2.1 km off the real course (OpenStreetMap's center is 28.6719, -81.2503).

## Future: real Front / Center / Back yardages

The yardage panel was removed for the demo. If it comes back, a free source for green locations is
**OpenStreetMap**, queried through the **Overpass API** (`https://overpass-api.de/api/interpreter`, no key).
Golf courses are mapped with tags like `golf=hole` (a line from tee to green, with `ref` = hole number and
often `par`), `golf=green` (green outline polygon), `golf=tee`, `golf=fairway` and `golf=bunker`.

Checked on 2026-11-10: around Dubsdread (28.5829, -81.3871) OSM returns all 18 `golf=hole` lines and 21
`golf=green` polygons. Coverage varies by course, so check each one.

How it would work:
1. **One-time import (backend):** a seed script queries Overpass for each course, matches each `golf=hole`
   to its green, and stores `holes[].green = { front, center, back }` as `[lng, lat]` points (or the whole
   polygon) on the course. Overpass is a shared free server, so query it once at import time, not live from
   the app.
2. **On the phone:** read the phone's GPS position and calculate the distance to each stored point. Front
   and back are the nearest and farthest edges of the green from the player. No API call per shot.

Paid alternatives with ready-made hole and green GPS data exist (for example iGolf and GolfAPI.io), but they
need a commercial license. OSM data is free under the ODbL, which requires crediting
"© OpenStreetMap contributors" in the app.
