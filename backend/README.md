# PinPoint API

The backend for PinPoint Golf: a REST API built with Node.js, Express 5 and Mongoose, storing its data in MongoDB Atlas.

- **Live:** https://pinpointgolf.duckdns.org/api
- **Interactive docs:** https://pinpointgolf.duckdns.org/api/docs (locally: http://localhost:5000/api/docs)

## Setup

Requires Node.js 26.

```bash
cd backend
npm install
cp .env.example .env     # then fill in the real values
npm run dev
```

You should see `MongoDB connected successfully via Mongoose` and `Server running on port 5000`. Check it with http://localhost:5000/api/health.

If the connection to Atlas times out, add your current IP address in Atlas under **Security → Network Access**. Some networks (like UCF Wi-Fi) block MongoDB's port; use a hotspot.

## Environment variables

Set in `backend/.env`. Never commit this file.

| Variable | What it is | Example |
|---|---|---|
| `MONGODB_URI` | Connection string for the database, ending in `/pinpoint` (or `/test` to develop without touching real users) | `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/pinpoint` |
| `JWT_SECRET` | Signs login tokens. Long and random; the server won't start without it | output of `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | How long a login lasts (optional, default `1h`) | `1h`, `7d` |
| `PORT` | Port the API listens on (optional, default `5000`) | `5000` |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Starts the API with nodemon (restarts when a file changes). For development. |
| `npm start` | Starts the API with plain Node. For the server. |
| `npm test` | Runs the automated tests (Vitest). |
| `node seed/courses.js` | Adds or updates the courses in the database. Safe to run again. |

## Folder structure

```text
backend/
├── server.js            app setup: middleware, routes, error handler, start-up
├── config/auth.js       JWT settings (reads JWT_SECRET, JWT_EXPIRES_IN)
├── routes/              which URL goes to which controller
│   ├── index.js         mounts every router under /api
│   ├── auth.js          /api/auth
│   ├── users.js         /api/users
│   ├── courses.js       /api/courses
│   ├── rounds.js        /api/rounds
│   ├── stats.js         /api/stats
│   └── docs.js          /api/docs (Swagger UI)
├── controllers/         the logic for each route
├── models/              Mongoose schemas: User, Course, Round
├── middleware/
│   ├── auth.js          createToken() and requireAuth
│   └── errorHandler.js  turns thrown errors into JSON responses
├── utils/
│   ├── toUser.js        the user object every route returns (never the password)
│   ├── validate.js      email, phone and bag checks, and the list of clubs
│   └── geo.js           reads lat / lng, builds the "closest first" query
├── seed/courses.js      course data
├── openapi.yaml         the API documentation
└── tests/api.test.js    automated tests
```

A request goes **route → (requireAuth) → controller → model → database**.

## Endpoints

Full details, request bodies and every response are in `/api/docs`.

| Method | Route | Login needed | Does |
|---|---|---|---|
| GET | `/api/health` | | Checks the API is running |
| POST | `/api/auth/register` | | Creates an account and returns a token |
| POST | `/api/auth/login` | | Logs in and returns a token |
| GET | `/api/auth/me` | ✅ | Returns the logged-in user |
| PATCH | `/api/users/me` | ✅ | Updates the logged-in user's profile |
| GET | `/api/courses` | | All courses, A to Z |
| GET | `/api/courses/nearby` | | The 10 nearest courses to `?lat=&lng=`, with `distanceMeters` (`maxDistance` in meters, default 80000) |
| GET | `/api/courses/search` | | Up to 10 courses whose name contains `?q=` (2+ characters). With `lat` / `lng`: within ~100 km, closest first |
| GET | `/api/courses/:id` | | One course with its holes |

### The user object

Register, login, `/api/auth/me` and `PATCH /api/users/me` all return the same user (built by `utils/toUser.js`):

```json
{
  "id": "6730f1c2a1b2c3d4e5f67890",
  "login": "johnaedo",
  "firstName": "John",
  "lastName": "Aedo",
  "email": "cs@ucf.edu",
  "phone": "(407) 555-0100",
  "bag": ["Driver", "3W", "5W", "4H", "5i", "6i", "7i", "8i", "9i", "PW", "GW", "SW", "LW"]
}
```

- `phone` is optional. Any format with 10 digits is accepted and saved as `(xxx) xxx-xxxx`.
- `bag` is the user's clubs in bag order: 1 to 14 different clubs from the list in `utils/validate.js`. New users get the 13 above.
- The password and role are never returned.

## Authentication

Register and login return a token. Send it with every request marked "Login needed":

```text
Authorization: Bearer <token>
```

The token holds the user's id, so protected routes always act on **the logged-in user**: a route never takes a user id from the URL or the body. A missing, invalid or expired token returns **401**, and the web app logs the user out on any 401.

## Errors

Every error is JSON with a real status code:

```json
{ "error": "Course not found." }
```

The web app shows `error` to the user, so messages are written for people.

| Code | Meaning |
|---|---|
| 400 | Bad input: a missing field, a wrong type, or a body that isn't valid JSON |
| 401 | Not logged in, or the token is invalid or expired |
| 404 | The thing asked for doesn't exist |
| 409 | Already exists (login taken) |
| 500 | Something broke on the server |

Controllers can let errors throw: Express 5 passes them to `middleware/errorHandler.js`, which sends the JSON response.

## Testing

**Automated tests** use a temporary in-memory database, so they never touch Atlas:

```bash
npm test
```

The first run downloads a small MongoDB (about a minute).

**Bruno:** the collection is in `api-tests/` at the root of the repo. Open it in Bruno, choose the **Development** (localhost) or **Production** (live site) environment, and run the collection. Register → Login saves the token for the protected requests.

## Deploying

Deploys are automatic. On every push to `main`, GitHub Actions runs `npm test`; if every test passes, it deploys the backend and the frontend to the droplet. If a test fails, nothing is deployed, so run `npm test` before pushing.

1. Work on a branch, then merge into `main`.
2. Watch the run on GitHub, in the **Actions** tab.
3. When it's green, check https://pinpointgolf.duckdns.org/api/health and log in on the site.

**On the droplet** (`ssh deploy@45.55.249.235`):

| What | Where |
|---|---|
| Backend | `/opt/pinpoint-api` |
| Frontend | `/var/www/pinpoint` |
| Environment variables | `/opt/pinpoint-api/.env` |
| Service | `pinpoint-api` (systemd, runs as `deploy`) |

```bash
systemctl --user status pinpoint-api      # is it running?
systemctl --user restart pinpoint-api     # after changing .env
journalctl --user -u pinpoint-api -n 50   # last 50 log lines
```

The droplet's `.env` is never overwritten by a deploy.