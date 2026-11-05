# PinPoint web app ↔ backend contract

The web app's API client lives in `src/lib/api/`:

| File | Purpose |
| --- | --- |
| `http.ts` | `fetch` wrapper: base URL, JSON, `Authorization: Bearer <token>`, `{ error }` messages, 401 handling |
| `backend.ts` | Mongoose response types (`ApiUser`, `ApiCourse`, `ApiRound`) and mappers to UI types |
| `index.ts` | The `api` object used by pages (login, register, courses, rounds, profile) |
| `local.ts` | localStorage store for demo mode and for routes that aren't built yet |

Set `VITE_API_URL` in `.env` (see `.env.example`). Any route that returns **404** is treated as
"not implemented yet" and the app quietly uses local data for that feature, so web app work
isn't blocked. Once the route exists, the app uses it automatically.

## Implemented on the backend today

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | – | `{ status: "ok" }` |
| POST | `/api/auth/register` (or `/api/register`) | `firstName, lastName, login, password, email` | 201 `{ message }` |
| POST | `/api/auth/login` (or `/api/login`) | `login, password` | `{ message, token, user: { id, login, firstName, lastName } }` |

`routes/index.js` mounts auth at `/api/auth`, but the README and Bruno tests use `/api/login`.
The client tries `/api/auth/*` first, then `/api/*`, so either works. The team should still pick one.

Register doesn't return a token, so the client logs in right after registering.

## Routes the web app already calls (still to build)

All require `Authorization: Bearer <token>`; the user comes from the JWT `sub`.
Responses can be a bare array/object or wrapped (`{ courses: [...] }`, `{ round: {...} }`).

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/api/courses` | – | `Course[]` |
| GET | `/api/courses/nearby` | `?lat=&lng=&maxDistance=<meters>` | `Course[]` (use `$near` on the 2dsphere index) |
| GET | `/api/rounds` | – | `Round[]` for the current user |
| GET | `/api/rounds/:id` | – | `Round` |
| POST | `/api/rounds` | `Round` without `_id` (see below) | created `Round` |
| DELETE | `/api/rounds/:id` | – | 204 |
| PATCH | `/api/users/me` | `{ firstName?, lastName?, email? }` | `{ user }` |

`POST /api/rounds` body sent by the app:

```json
{
  "userId": "<from session, prefer req.user from JWT>",
  "courseId": "<Course _id>",
  "courseName": "Dubsdread Golf Course",
  "date": "2025-10-25T14:02:00.000Z",
  "status": "completed",
  "totalStrokes": 84,
  "totalPar": 72,
  "score": [{ "holeNumber": 1, "par": 4, "strokes": 5, "putts": 2 }]
}
```

Rounds with `status: "in-progress"` are ignored in history (the live round is kept on the device).

## Data notes

- **Course coordinates must be GeoJSON order `[lng, lat]`.** In `seed/courses.js`,
  `[(28.58, -81.38)]` uses the JS comma operator and stores only `[-81.38]`. It should be
  `coordinates: [-81.38707701727697, 28.582884440411796]`. The client skips courses without valid coordinates.
- **`holes` should be one entry per hole**: `[{ number: 1, par: 4 }, { number: 2, par: 3 }, ...]`.
  The seed stores an aggregate (`[{ number: 18, par: 70 }]`). The client turns that into
  an estimated hole-by-hole layout with the right count and total par, but real per-hole data is better.
  Optional per-hole `yards`/`handicap` and course `rating`/`slope` are displayed when present.
- `seed/courses.js` requires `../models/course`, but the file is `Course.js` (this breaks on case-sensitive Linux).
- The login response doesn't include `email`. Adding it lets the profile page show it.
- JWTs expire after 1h. The app signs the user out at expiry, and any round in progress stays saved on the device.
