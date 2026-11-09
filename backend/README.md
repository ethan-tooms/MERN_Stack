# PinPoint API

The backend for PinPoint Golf: a REST API built with Node.js, Express 5 and Mongoose, storing its data in MongoDB Atlas.

- **Live:** https://mern.pinpointgolf.xyz/api
- **Interactive docs:** https://mern.pinpointgolf.xyz/api/docs (locally: http://localhost:5000/api/docs)

## Setup

Requires Node.js 26.

```bash
cd backend
npm install
cp .env.example .env     # then fill in the real values
npm run dev
```

You should see `MongoDB connected successfully via Mongoose` and `Server running on port 5000`. Check it with http://localhost:5000/api/health.

## Environment variables

Set in `backend/.env`. Never commit this file.

| Variable | What it is | Example |
|---|---|---|
| `MONGODB_URI` | Connection string for the database, ending in `/pinpoint` | `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/pinpoint` |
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
| GET | `/api/courses` | | All courses, A to Z. `?search=` filters by name or address |
| GET | `/api/courses/nearby` | | Courses near `?lat=&lng=`, closest first (`maxDistance` in meters, default 80000) |
| GET | `/api/courses/:id` | | One course with its holes |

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

## Deploying to the droplet

The live API runs on the droplet with pm2, from `/var/www/MERN_Stack-main/backend`. Apache serves the website and forwards `/api` to port 5000.

1. On your computer, from the root of the repo, after `git pull`:
   ```bash
   rsync -az --exclude node_modules --exclude .env backend/ root@104.131.178.205:/var/www/MERN_Stack-main/backend/
   ```
2. On the droplet (`ssh root@104.131.178.205`):
   ```bash
   cd /var/www/MERN_Stack-main/backend
   npm install --omit=dev
   pm2 restart pinpoint-api
   pm2 logs pinpoint-api --lines 10 --nostream
   ```
3. Check https://mern.pinpointgolf.xyz/api/health and log in on the site.

The droplet's `.env` stays in place; rsync never touches it. If a change only edits `openapi.yaml`, no restart is needed.

**Rollback:** the previous backend is kept at `~/mern/backend`.

```bash
pm2 delete pinpoint-api
cd ~/mern/backend
pm2 start server.js --name pinpoint-api
pm2 save
```