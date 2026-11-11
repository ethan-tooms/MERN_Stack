# PinPoint mobile: API requests

Every request the iPhone app will send, worked out from the finalized screens in
[SCREENS.md](SCREENS.md). The API team builds the handlers; the app side is already written in
[`mobile/src/api/`](../mobile/src/api/) and calls exactly these routes.

- Base URL: `https://mern.pinpointgolf.xyz` (dev: `http://<your-laptop-ip>:5000`, since the phone can't reach `localhost`)
- All bodies are JSON unless noted. Every error is `{ "error": "Message for people" }` with a real status code.
- 🔒 = needs `Authorization: Bearer <token>`. The user always comes from the token (`req.user.id`), never from the URL or body.
- Status: ✅ built · 🔧 built, needs a change · 🆕 new (stub in `backend/controllers/roundsController.js` returns 501 until built)

## Summary

| # | Status | Method | Route | Screen / action | Priority |
| --- | --- | --- | --- | --- | --- |
| 1 | 🔧 | POST | `/api/auth/register` | Register → Create account | P1 |
| 2 | 🔧 | POST | `/api/auth/login` | Login → Sign in | P1 |
| 3 | 🔧 | GET | `/api/auth/me` 🔒 | App launch ("Keep me signed in"), Profile header | P1 |
| 4 | 🔧 | PATCH | `/api/users/me` 🔒 | Profile → Save changes, My bag | P2 |
| 5 | ✅ | GET | `/api/courses/nearby?lat&lng&maxDistance` | Courses list | P1 |
| 6 | ✅ | GET | `/api/courses?search=` | Courses search box | P1 |
| 7 | ✅ | GET | `/api/courses/:id` | Live Scoring (hole par / yards) | P1 |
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

Unchanged from today (`models/Course.js`): `_id`, `courseName`, `address`, `location` (`[lng, lat]`),
`numberOfHoles`, `par`, `holes: [{ number, par, yards }]`.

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

## Courses (built, no changes)

### 5. ✅ `GET /api/courses/nearby?lat=28.60&lng=-81.20&maxDistance=80000`

**200** `Course[]`, closest first. **400** when lat / lng are missing or not numbers.

### 6. ✅ `GET /api/courses?search=winter`

**200** `Course[]`, A–Z, filtered by name or address.

### 7. ✅ `GET /api/courses/:id`

**200** `Course` · **400 / 404** `"Course not found."`

---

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
- Later: also delete the round's uploaded videos.

### 13. 🆕 List rounds: `GET /api/rounds?status=completed`

- **200** `Round[]` for the logged-in user, newest first (`startedAt` descending).
  `status` is optional; the app always asks for `completed`.
- Include `score[]` with `strokes`, `putts`, `par` and `shots`: the phone calculates
  Stats, Scoring by par, GIR (strokes − putts ≤ par − 2) and the Courses badges from it.
- Optional later: `?limit=20`.

### 14. 🆕 One round: `GET /api/rounds/:id`

- **200** `Round` · **404** round not found

### 15. 🆕 Upload swing video: `POST /api/rounds/:id/holes/:holeNumber/shots/:shotId/video` (P3)

- Body: `multipart/form-data`, one file field named `video` (`video/mp4` or `video/quicktime`).
  The phone compresses to 720p and caps clips at 10 s, so files are about 1–3 MB; reject over **15 MB**.
- Store the file on disk (e.g. `uploads/videos/<shotId>.mp4`, served statically) or in cloud storage.
  **Do not put the video in MongoDB**; save only its URL on the shot.
- **200** `{ "videoUrl": "https://mern.pinpointgolf.xyz/uploads/videos/6740a2.mp4" }`
- **400** no file / wrong type · **404** round or shot not found · **413** too large
- Needs `npm install multer` in `backend/`.

---

## The demo flow, request by request

1. Sign in → **#2** (or Register → **#1**). Launch with a saved token → **#3**.
2. Courses screen → **#5** (and **#13** for the badges). Typing in search → **#6**.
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
