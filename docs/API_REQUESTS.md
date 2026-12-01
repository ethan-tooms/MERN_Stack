# PinPoint mobile: API requests

Every request the iPhone app will send, worked out from the finalized screens in
[SCREENS.md](SCREENS.md). The API team builds the handlers; the app side is already written in
[`mobile/src/api/`](../mobile/src/api/) and calls exactly these routes.

- Base URL: `https://mern.pinpointgolf.xyz` (dev: `http://<your-laptop-ip>:5000`, since the phone can't reach `localhost`)
- All bodies are JSON unless noted. Every error is `{ "error": "Message for people" }` with a real status code.
- 🔒 = needs `Authorization: Bearer <token>`. The user always comes from the token (`req.user.id`), never from the URL or body.
- Status: ✅ built · 🔧 built, needs a change · 🆕 new (a stub in `backend/controllers/` returns 501 until built)

## Summary

| # | Status | Method | Route | Screen / action | Priority |
| --- | --- | --- | --- | --- | --- |
| 1 | 🔧 | POST | `/api/auth/register` | Register → Create account | P1 |
| 2 | 🔧 | POST | `/api/auth/login` | Login → Sign in | P1 |
| 3 | 🔧 | GET | `/api/auth/me` 🔒 | App launch ("Keep me signed in"), Profile header | P1 |
| 4 | 🔧 | PATCH | `/api/users/me` 🔒 | Profile → Save changes, My bag | P2 |
| 5 | 🔧 | GET | `/api/courses/nearby?lat&lng` | Courses list: the 10 nearest courses, from OpenStreetMap | P1 |
| 6 | 🆕 | GET | `/api/courses/search?q&lat&lng` | Courses search box: course names from OpenStreetMap | P1 |
| 7 | 🔧 | GET | `/api/courses/:id` | Live Scoring (hole par / yards), holes loaded from OpenStreetMap | P1 |
| 8 | 🆕 | POST | `/api/rounds` 🔒 | Courses → Start round | P1 |
| 9 | 🆕 | PUT | `/api/rounds/:id/holes/:holeNumber` 🔒 | Shot logger → Update scorecard | P1 |
| 10 | 🆕 | POST | `/api/rounds/:id/holes/:holeNumber/shots` 🔒 | Shot logger → Log shot | P1 |
| 11 | 🆕 | PATCH | `/api/rounds/:id` 🔒 | Live Scoring → End round / Finish round | P1 |
| 12 | 🆕 | DELETE | `/api/rounds/:id` 🔒 | Discard round, leave from hole 1, Round detail → Delete | P1 |
| 13 | 🆕 | GET | `/api/rounds?status=completed` 🔒 | Rounds tab, Stats, Courses badges | P1 |
| 14 | 🆕 | GET | `/api/rounds/:id` 🔒 | Round detail | P1 |
| 15 | 🆕 | POST | `/api/rounds/:id/holes/:holeNumber/shots/:shotId/video` 🔒 | Shot logger → swing video upload | P3 |

P1 = needed for the demo flow (sign in → start round → log shots → finish → see it in Rounds / Stats).
P2 = profile editing. P3 = video upload (needs `multer` and file storage).

**Courses come from OpenStreetMap**, not a hand-made list. See [Courses from OpenStreetMap](#courses-from-openstreetmap)
below for how #5–#7 find courses and holes, and what MongoDB caches.

**No stats routes.** Stats, the Courses "Your avg / Played 6×" badges and Scoring by par are all
calculated on the phone from #13. `routes/stats.js` can stay empty.

---

## Data shapes

### User (as returned to the app)

```json
{
  "id": "6730f1c2a1b2c3d4e5f67890",
  "login": "alexmorgan",
  "firstName": "Alex",
  "lastName": "Morgan",
  "email": "alex@example.com",
  "phone": "(407) 555-0100",
  "bag": ["Driver", "3W", "5W", "4H", "5i", "6i", "7i", "8i", "9i", "PW", "GW", "SW", "LW"]
}
```

`bag` is new (see #4). Never include `password`.

### Course

Found in OpenStreetMap and cached in the `courses` collection (see [Courses from OpenStreetMap](#courses-from-openstreetmap)).

```json
{
  "_id": "6740c1...",
  "osm": { "type": "relation", "id": 4446663 },
  "courseName": "Tuscawilla Country Club",
  "address": "1500 Winter Springs Boulevard, Winter Springs, FL 32708",
  "city": "Winter Springs",
  "state": "FL",
  "website": "https://www.tuscawillacc.com/",
  "location": { "type": "Point", "coordinates": [-81.2502605, 28.6719138] },
  "holesStatus": "complete",
  "numberOfHoles": 18,
  "par": 72,
  "holes": [{ "number": 1, "par": 4, "yards": 381 }, { "number": 2, "par": 5, "yards": 512 }],
  "distanceMeters": 9180
}
```

- `osm` is the OpenStreetMap id. It's unique: the same course is never cached twice.
- `location` is the center of the course outline, `[lng, lat]`.
- `holesStatus`: `not-loaded` (only the name and location are known yet), `complete` (every hole has a par),
  `partial` (some holes missing), or `none` (OpenStreetMap has no holes for it).
  `holes`, `numberOfHoles` and `par` are filled once holes are loaded (#7 or #8).
- `yards` is the length of OpenStreetMap's tee-to-green line for the hole. It's left out when unknown.
- `distanceMeters` is only in #5 and #6 responses: the distance from the `lat` / `lng` sent.

### Round (new shape for `models/Round.js`)

```json
{
  "_id": "6740a1...",
  "userId": "6730f1...",
  "courseId": "6af1fb...",
  "courseName": "Dubsdread Golf Course",
  "status": "in-progress",
  "startedAt": "2026-11-17T14:02:00.000Z",
  "finishedAt": null,
  "date": "2026-11-17T14:02:00.000Z",
  "totalStrokes": 9,
  "totalPutts": 3,
  "totalPar": 70,
  "holesPlayed": 2,
  "score": [
    {
      "holeNumber": 1,
      "par": 4,
      "strokes": 5,
      "putts": 2,
      "shots": [
        {
          "_id": "6740a2...",
          "shotNumber": 1,
          "club": "Driver",
          "result": "Draw",
          "location": { "lat": 28.5862, "lng": -81.3871, "accuracy": 7 },
          "videoUrl": null,
          "loggedAt": "2026-11-17T14:06:10.000Z"
        }
      ]
    },
    { "holeNumber": 2, "par": 4, "strokes": null, "putts": null, "shots": [] }
  ]
}
```

Changes from the current model:
- `score[]` gets `strokes` and `putts` (Number, `null` until the hole is saved).
- `score[].swing[]` is renamed to `score[].shots[]`, each with `shotNumber`, `club`, `result`,
  `location`, `videoUrl`, `loggedAt`. `swingType` and `video` are dropped (putts are a count, not shots).
- Round gets `startedAt`, `finishedAt`, `totalPutts`, `holesPlayed`. `status` keeps its enum.
- `result` is one of `Pure`, `Fade`, `Draw`, `Fat`, `Thin`.
- `location` is where the shot **finished**: the golfer logs each shot after walking to the ball.
- Totals only count holes with `strokes` set. `totalPar` = par of all holes on the course.

---

## Auth and profile

### 1. 🔧 Register: `POST /api/auth/register`

```json
{ "firstName": "Alex", "lastName": "Morgan", "login": "alexmorgan", "email": "alex@example.com", "password": "secret123" }
```

- **201** `{ "message", "token", "user": User }` (log the user straight in)
- **400** missing login / password · **409** `"Login already exists"`
- Change: return `user` in the User shape above (today it returns the raw document). The app checks
  first / last name, email `@` and password ≥ 6 characters before sending; the server can do the same.

### 2. 🔧 Login: `POST /api/auth/login`

```json
{ "login": "alexmorgan", "password": "secret123" }
```

- **200** `{ "message", "token", "user": User }`
- **400** missing fields · **401** `"Invalid login or password"`
- Change: add `bag` to `user`.

### 3. 🔧 Current user: `GET /api/auth/me` 🔒

- **200** `{ "user": User }` · **401** · **404** `"User not found."`
- Called on launch when "Keep me signed in" saved a token. Change: add `bag`.

### 3b. 🆕 Refresh the sign-in: `POST /api/auth/refresh` 🔒

- **200** `{ "token", "user": User }`: a new token with a full lifetime · **401** expired or bad token · **404** `"User not found."`
- The phone app calls it on launch, when it comes back on screen and every 15 minutes while open, so a long round doesn't sign the golfer out.

### 4. 🔧 Update profile / bag: `PATCH /api/users/me` 🔒

Send only what changed:

```json
{ "firstName": "Alex", "lastName": "Morgan", "email": "alex@example.com", "phone": "(407) 555-0100" }
```
```json
{ "bag": ["Driver", "3W", "7W", "4H", "5i", "6i", "7i", "8i", "9i", "PW", "GW", "SW"] }
```

- **200** `{ "message": "Profile updated.", "user": User }`
- **400** invalid values. Suggested checks:
  - `email` contains `@`
  - `phone` is `""` or matches `^\(\d{3}\) \d{3}-\d{4}$` (the app always sends `(xxx) xxx-xxxx`)
  - `bag` is 1–14 unique strings from: `Driver 3W 5W 7W 3H 4H 5H 3i 4i 5i 6i 7i 8i 9i PW GW SW LW`
- Change: add `bag` to the allowed fields and to `models/User.js`
  (`bag: { type: [String], default: [the 13 clubs above] }`).

---

## Courses

None of these need a login. The app always sends the phone's location (`lat`, `lng`).
If location is off, the app skips #5 and asks the user to search (#6 without `lat` / `lng`).

### 5. 🔧 10 nearest courses: `GET /api/courses/nearby?lat=28.6024&lng=-81.2001`

- **200** `Course[]`: the **10 nearest named golf courses**, closest first, each with `distanceMeters`.
  Holes are not loaded yet (`holesStatus: "not-loaded"` for new ones).
- **400** when `lat` / `lng` are missing or not numbers. **502** `"Can't reach the course map right now. Try again."`
  only if OpenStreetMap fails **and** nothing is cached nearby.
- Change from today: courses come from OpenStreetMap instead of the seeded list; always 10; `maxDistance` is gone.
- How: [Finding the nearest courses](#finding-the-nearest-courses).

### 6. 🆕 Search by name: `GET /api/courses/search?q=tusc&lat=28.6024&lng=-81.2001`

- `q`: at least 2 characters. Partial words match (`tusc` → Tuscawilla Country Club).
- `lat` / `lng` optional. With them, results are limited to about **100 km (60 mi)** around the user and
  sorted by distance. Without them, the search covers the US.
- **200** `Course[]`, up to **10**, each with `distanceMeters` when `lat` / `lng` were sent. `[]` if nothing matches.
- **400** `q` shorter than 2 characters. **502** search service unavailable.
- New route: register it **before** `/:id` in `routes/courses.js`. The existing `GET /api/courses?search=`
  stays for the web app (it searches cached courses only).
- How: [Searching by name](#searching-by-name).

### 7. 🔧 One course with holes: `GET /api/courses/:id`

- **200** `Course` with `holes` loaded. The first time a course is opened its holes are fetched from
  OpenStreetMap and cached; after that it's instant.
- **400 / 404** `"Course not found."`
- Change from today: load holes when `holesStatus` is `not-loaded`. How: [Loading a course's holes](#loading-a-courses-holes).

## Rounds

All 🔒. A round that isn't the user's must return **404** (not 403), so ids can't be probed.

### 8. 🆕 Start round: `POST /api/rounds`

```json
{ "courseId": "6af1fb536c4c58e1680855c7" }
```

- **201** `Round` with `status: "in-progress"`, `startedAt` = now, and `score[]` built from the
  course's holes (`par` filled, `strokes` / `putts` `null`, `shots` `[]`). Copy `courseName` and `totalPar`.
- **400** missing / invalid `courseId` · **404** `"Course not found."`
- The app always starts a fresh round from the green **Start round** button.
- If the course's holes aren't loaded yet, load them first (same as #7). Holes OpenStreetMap doesn't have
  start at **par 4** and are flagged `parEstimated: true` in `score[]` (see open decision below).

> The existing web app also POSTs a whole finished round to this route
> (`{ courseId, courseName, date, status: "completed", score: [{ holeNumber, par, strokes, putts }] }`).
> Accept that body too: if `score` is present, save it as given and compute the totals.

### 9. 🆕 Save a hole: `PUT /api/rounds/:id/holes/:holeNumber`

Sent by **Update scorecard** (strokes = shots logged + putts):

```json
{ "strokes": 5, "putts": 2 }
```

- **200** the updated `Round` (totals recalculated)
- **400** `strokes` not an integer 1–15, `putts` not 0–`strokes`, or `holeNumber` outside the course
- **404** round not found

### 10. 🆕 Log a shot: `POST /api/rounds/:id/holes/:holeNumber/shots`

Sent by **Log shot** at the ball:

```json
{
  "club": "Driver",
  "result": "Draw",
  "location": { "lat": 28.5862, "lng": -81.3871, "accuracy": 7 }
}
```

- `location` is optional (left out when the phone's location is off).
- **201** the new shot: `{ "_id", "shotNumber", "club", "result", "location", "videoUrl": null, "loggedAt" }`.
  `shotNumber` = number of shots already on the hole + 1.
- **400** missing `club` / bad `result` · **404** round not found

### 10b. 🆕 Delete a shot: `DELETE /api/rounds/:id/holes/:holeNumber/shots/:shotId`

- **200** the updated Round. The shot's swing video is deleted too, and the hole's other shots are numbered 1, 2, 3… again.
- If the hole was already scored, one stroke comes off it (a hole left with no strokes goes back to unscored).
- **400** hole not on the course · **404** round or shot not found

### 11. 🆕 End / finish round: `PATCH /api/rounds/:id`

Sent by **End round** (menu) and **Finish round** (after the last hole):

```json
{ "status": "completed" }
```

- **200** `Round` with `status: "completed"`, `finishedAt` = now, totals recalculated
- **400** `"Score at least one hole before ending the round."` if no hole has `strokes`
  (the app sends #12 instead when nothing is scored)
- **404** round not found

### 12. 🆕 Delete round: `DELETE /api/rounds/:id`

Sent by **Discard round**, **leaving from hole 1**, and **Delete round** on Round detail.

- **204** no body · **404** round not found
- Also deletes the round's swing video files from the server's disk.

### 13. 🆕 List rounds: `GET /api/rounds?status=completed`

- **200** `Round[]` for the logged-in user, newest first (`startedAt` descending).
  `status` is optional; the app always asks for `completed`.
- Include `score[]` with `strokes`, `putts`, `par` and `shots`: the phone calculates
  Stats, Scoring by par, GIR (strokes − putts ≤ par − 2) and the Courses badges from it.
- Optional later: `?limit=20`.

### 14. 🆕 One round: `GET /api/rounds/:id`

- **200** `Round` · **404** round not found

### 15. 🆕 Upload swing video: `POST /api/rounds/:id/holes/:holeNumber/shots/:shotId/video` (P3)

Sent after **Log shot** when a swing video was recorded for that shot.

- Body: `multipart/form-data`, one file field named `video` (`video/mp4` or `video/quicktime`).
- **The phone records straight to the final file**: HEVC (`hvc1`) 1080p at 4 Mbps, at most 10 s,
  so about 5 MB (`mobile/src/lib/video.ts`). Nothing re-encodes it, so no quality is lost to a second
  compression pass. The server stores it as it arrives.
- Stored on the server's disk in `backend/uploads/videos/<random>.mov` (the deploy skips that folder),
  served at `/api/videos/<random>.mov`. The name is random so a URL can't be guessed from a shot id.
  **The video is never put in MongoDB**; the shot keeps `videoUrl` and `videoBytes`.
- Limits (`backend/utils/videos.js`): 15 MB per file, 500 MB per user, and no uploads while the disk
  has under 2 GB free. Replacing a shot's video or deleting the round deletes the old file.
- The round, the shot, the user's limit and the free disk space are checked **before** the file is
  received, and the file's first bytes must be an MP4 / QuickTime `ftyp` box.
- **200** `{ "videoUrl": "/api/videos/2b0c…e1.mov" }` (a path on the API server)
- **400** no file / not MP4 or MOV · **404** round or shot not found · **413** over 15 MB
- **507** the user's 500 MB is used up, or the server has under 2 GB free

---

## Courses from OpenStreetMap

The backend is the only part that talks to OpenStreetMap. The phone only calls #5–#7. That keeps one
cache for everyone, one place to handle slow or failed lookups, and the services' usage rules in one place.
All three services below are free and need no API key.

| Job | Service | Speed seen in testing |
| --- | --- | --- |
| 10 nearest courses (#5) | Overpass API `https://overpass-api.de/api/interpreter` | 55 s for a 25 km search (busy public server) |
| Search by name (#6) | Photon `https://photon.komoot.io/api/` | under 1 s |
| A course's holes (#7, #8) | Overpass API | a few seconds per course |

Send a `User-Agent` that names the app (e.g. `PinPointGolf/1.0 (+https://mern.pinpointgolf.xyz)`) on every
request, and keep traffic light: these are shared public servers. The app must show
**"© OpenStreetMap contributors"** on the Courses screen (OpenStreetMap's license requires it).

### Finding the nearest courses

1. Look in MongoDB first: `Course.find({ location: { $near: { $geometry: { type: "Point", coordinates: [lng, lat] }, $maxDistance: 50000 } } }).limit(10)`.
2. If 10 were found and this area was looked up in the last **30 days**, return them. Done.
3. Otherwise ask Overpass for named golf courses around the user, widening until there are 10:

   ```
   [out:json][timeout:60];
   nwr["leisure"="golf_course"]["name"](around:25000,28.6024,-81.2001);
   out tags center;
   ```

   Try 25 km, then 50 km, then 100 km. Each result has `type`, `id`, `center { lat, lon }` and `tags`
   (`name`, `addr:street`, `addr:housenumber`, `addr:city`, `addr:state`, `addr:postcode`, `website`).
4. Upsert each course by `osm.type` + `osm.id` (`holesStatus: "not-loaded"` for new ones), remember that this
   area was looked up (e.g. an `areaLookups` collection with a rounded lat/lng and a date), and return the
   10 nearest with `distanceMeters`.
5. If Overpass fails or times out, return whatever is cached nearby. Return 502 only if nothing is.

Tested from UCF (28.6024, -81.2001): 19 named courses within 25 km; the nearest were Fairways Golf Club
(2.8 mi), Twin Rivers (3.5 mi), Eastwood (5.2 mi), Tuscawilla (5.7 mi) and Stoneybrook (6.0 mi).

Overpass is slow when busy, so **before the demo, open the Courses screen once at the demo location** to
fill the cache.

Courses mapped without a name are skipped: they can't be shown or searched.

### Searching by name

Ask Photon, limited to golf courses, with a box of about ±0.9° (≈ 100 km) around the user:

```
GET https://photon.komoot.io/api/?q=tusc&osm_tag=leisure:golf_course&limit=10&bbox=-82.10,27.70,-80.30,29.50
```

(`bbox` is `minLng,minLat,maxLng,maxLat`. Leave it out when no location was sent.) Each feature has
`geometry.coordinates` (`[lng, lat]`) and `properties` (`name`, `osm_type` `R`/`W`/`N` = relation/way/node,
`osm_id`, `street`, `housenumber`, `city`, `state`, `postcode`). Upsert each into `courses` the same way as
above, then return them sorted by distance.

Tested: `tusc` → Tuscawilla Country Club, `dubs` → Dubsdread Golf Course, `stoneybrook`, `north shore`
and `winter park` all found their course in under a second.

Overpass can't do this job: a name search over 80 km timed out after 65 seconds.

### Loading a course's holes

When #7 or #8 needs holes and `holesStatus` is `not-loaded`:

```
[out:json][timeout:60];
relation(4446663);        // or way(<id>) when osm.type is "way"
map_to_area->.a;
way["golf"="hole"](area.a);
out tags geom;
```

Each hole way has `tags.ref` (hole number), `tags.par` and its tee-to-green line (`geometry`, a list of
`{ lat, lon }`). Save `holes: [{ number, par, yards }]` sorted by number, with `yards` = the line's length
(sum of the distances between its points, in meters × 1.0936). Then set `numberOfHoles`, `par`
(sum of pars) and `holesStatus`: `complete` / `partial` / `none`. Save `holesFetchedAt`; reload after 90 days.

Tested: Tuscawilla Country Club has all 18 holes with par (total 72, matching the old seed file), plus
18 greens, 22 tees and 75 bunkers. Earlier checks found full or partial holes for Dubsdread, Winter Park,
Twin Rivers and Stoneybrook.

### Open decision: holes OpenStreetMap doesn't have

Some courses have no holes (or some missing). The plan above starts those holes at **par 4** with
`parEstimated: true`. The app would then need a way to fix the par on Live Scoring (for example,
tapping "Par 4?" on the hole). That screen change isn't designed yet.

## The demo flow, request by request

1. Sign in → **#2** (or Register → **#1**). Launch with a saved token → **#3**.
2. Courses screen → **#5** with the phone's location (and **#13** for the badges). Typing in search → **#6**.
3. Start round → **#8**, then **#7** for the hole pars and yards.
4. At the ball → **#10** for each shot (+ **#15** if a swing video was recorded).
5. Update scorecard → **#9**.
6. Finish round / End round → **#11**. Discard / leave on hole 1 → **#12**.
7. Rounds tab → **#13**, tap a round → **#14**, Delete → **#12**.
8. Stats → **#13** (calculated on the phone).
9. Profile → **#3**, Save changes / My bag → **#4**. Log out → no request (delete the token).

## Testing with Bruno

Add requests for #8–#14 to `api-tests/` the same way as the existing ones (they save `{{token}}`
on Login). Suggested order: Login → Start Round (save `roundId`) → Log Shot → Save Hole →
Finish Round → List Rounds → Get Round → Delete Round.
