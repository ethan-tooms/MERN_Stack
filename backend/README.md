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
| `BREVO_API_KEY` | Brevo API key: sends the codes over HTTPS. **Use this on the droplet** (see below) | `xkeysib-…` |
| `SMTP_FROM` | Sender address shown in the email. With Brevo it must be a sender verified in Brevo; with Gmail it's optional (defaults to `SMTP_USER`) | `pinpointgolf.team@gmail.com` |
| `SMTP_USER` | Gmail address to send from (laptop only: Gmail SMTP is blocked on DigitalOcean) | `pinpointgolf.team@gmail.com` |
| `SMTP_PASS` | A Google **App Password** for that account (not its normal password, see below) | 16 letters |

How codes are sent (`utils/mailer.js`), first match wins:
1. `BREVO_API_KEY` set: Brevo's email API over HTTPS.
2. `SMTP_USER` + `SMTP_PASS` set: Gmail over SMTP.
3. Neither: no email is sent, the codes are printed in the server log instead, so everything still works on a laptop.

Every send gives up after 10 seconds, so a mail problem answers **502** quickly instead of leaving the app waiting.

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
│   └── docs.js          /api/docs (Swagger UI)
├── controllers/         the logic for each route
├── models/              Mongoose schemas: User, Course, Round
├── middleware/
│   ├── auth.js          createToken() and requireAuth
│   └── errorHandler.js  turns thrown errors into JSON responses
├── utils/
│   ├── toUser.js        the user object every route returns (never the password)
│   ├── validate.js      email, phone and bag checks, and the list of clubs
│   ├── geo.js           reads lat / lng, builds the "closest first" query
│   ├── osm.js           OpenStreetMap: course search (Photon) and holes (Overpass)
│   ├── codes.js         6-digit email codes: create, hash, check
│   └── mailer.js        sends the codes by email (Brevo API, or Gmail SMTP on a laptop)
├── seed/courses.js      course data
├── openapi.yaml         the API documentation
└── tests/               automated tests (api.test.js, osm.test.js)
```

A request goes **route → (requireAuth) → controller → model → database**.

## Endpoints

Full details, request bodies and every response are in `/api/docs`.

| Method | Route | Login needed | Does |
|---|---|---|---|
| GET | `/api/health` | | Checks the API is running |
| POST | `/api/auth/register` | | Creates an account and emails a 6-digit code. No token until the email is verified |
| POST | `/api/auth/verify-email` | | Checks the code: verifies the email and logs in (returns a token) |
| POST | `/api/auth/resend-code` | | Emails a new verification code |
| POST | `/api/auth/login` | | Logs in and returns a token. 403 until the email is verified |
| POST | `/api/auth/forgot-password` | | Emails a password reset code |
| POST | `/api/auth/reset-password` | | Sets a new password with the reset code |
| GET | `/api/auth/me` | ✅ | Returns the logged-in user |
| PATCH | `/api/users/me` | ✅ | Updates the logged-in user's profile |
| GET | `/api/courses` | | All courses, A to Z |
| GET | `/api/courses/nearby` | | The 10 nearest courses to `?lat=&lng=`, with `distanceMeters` (`maxDistance` in meters, default 80000) |
| GET | `/api/courses/search` | | Up to 10 courses whose name contains `?q=` (2+ characters). With `lat` / `lng`: within ~100 km, closest first. Also searches OpenStreetMap |
| GET | `/api/courses/:id` | | One course with its holes (loaded from OpenStreetMap on a course's first visit) |

### The user object

Register, verify-email, login, `/api/auth/me` and `PATCH /api/users/me` all return the same user (built by `utils/toUser.js`):

```json
{
  "id": "6730f1c2a1b2c3d4e5f67890",
  "login": "johnaedo",
  "firstName": "John",
  "lastName": "Aedo",
  "email": "cs@ucf.edu",
  "phone": "(407) 555-0100",
  "bag": ["Driver", "3W", "5W", "4H", "5i", "6i", "7i", "8i", "9i", "PW", "GW", "SW", "LW"],
  "emailVerified": true
}
```

- `phone` is optional. Any format with 10 digits is accepted and saved as `(xxx) xxx-xxxx`.
- `bag` is the user's clubs in bag order: 1 to 14 different clubs from the list in `utils/validate.js`. New users get the 13 above.
- `emailVerified` is `false` between register and verify-email.
- The password, role and email codes are never returned.

## Authentication

Verify-email and login return a token (register doesn't: the email must be verified first). Send it with every request marked "Login needed":

```text
Authorization: Bearer <token>
```

The token holds the user's id, so protected routes always act on **the logged-in user**: a route never takes a user id from the URL or the body. A missing, invalid or expired token returns **401**, and the web app logs the user out on any 401.

### Email verification and password reset

Both use a 6-digit code sent by email (`utils/codes.js`, `utils/mailer.js`):

1. **Register** creates the account with `emailVerified: false` and emails a code. Login answers **403** until the email is verified.
2. **Verify-email** `{ login, code }` checks the code, marks the email verified and returns a token. **Resend-code** `{ login }` emails a new one.
3. **Forgot-password** `{ login }` emails a reset code. **Reset-password** `{ login, code, password }` sets the new password; the user then logs in with it.

Codes expire after 15 minutes, work only once, and stop working after 5 wrong tries. Only a bcrypt hash of each code is saved. Every bad code gets the same message, and resend / forgot always give the same answer, so none of these reveal which logins exist.

Users saved before verification existed (like the seed users `johnaedo` and `test`) have no `emailVerified` field; the model's default (`true`) applies to them, so they can still log in.

**Why Brevo on the droplet:** DigitalOcean blocks outgoing email ports (25, 465, 587) on droplets, so Gmail SMTP just times out there ("could not send the email: Connection timeout" in the log). Brevo's API uses HTTPS (port 443), which is never blocked.

**Setting up Brevo** (once, for `BREVO_API_KEY` / `SMTP_FROM`):
1. Create a free account at brevo.com (300 emails a day, plenty for this project).
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender** with the team address (e.g. the team Gmail). Brevo emails it a link: click it to verify.
3. **SMTP & API → API Keys → Generate a new API key** (name it "PinPoint"). Copy it: Brevo shows it once.
4. In the droplet's `/opt/pinpoint-api/.env` set `BREVO_API_KEY=` that key and `SMTP_FROM=` the verified sender, then `systemctl --user restart pinpoint-api`.
5. Test it: ask for a reset code on the site. Problems (bad key, unverified sender) show in the log as `Brevo answered 4xx: …`.

Brevo emails to Gmail sometimes land in **Spam** at first; marking one "Not spam" fixes it for that inbox.

**Setting up the Gmail account** (laptop only, once, for `SMTP_USER` / `SMTP_PASS`):
1. Use a team Gmail account and turn on **2-Step Verification** (Google Account → Security).
2. Google Account → Security → **App passwords** → create one (name it "PinPoint"). Google shows a 16-letter password once.
3. Put the address in `SMTP_USER` and those 16 letters (without spaces) in `SMTP_PASS` in `backend/.env`.

## Courses from OpenStreetMap

Courses aren't only the seeded ones: the API finds them on OpenStreetMap and saves them in `courses` (`utils/osm.js`). The apps only ever call our API.

| When | Service | Saves |
|---|---|---|
| `GET /api/courses/search` has fewer than 10 matches in our database | Photon (search, under 1 s) | name, OSM id, location, address parts, website; `holesStatus: "not-loaded"` |
| `GET /api/courses/:id` on a course with `holesStatus: "not-loaded"` | Overpass (map data, a few seconds) | each hole's number, par and yards; `holesStatus` becomes `complete`, `partial` or `none` |

- A course is saved once per OpenStreetMap id (unique index on `osm.type` + `osm.id`); a course already saved is never overwritten.
- If OpenStreetMap is slow or down, the API answers from our own courses instead of failing.
- OpenStreetMap's license requires showing **"© OpenStreetMap contributors"** wherever these courses appear in the apps.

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
| 403 | Right password, but the email isn't verified yet |
| 404 | The thing asked for doesn't exist |
| 409 | Already exists (login taken) |
| 500 | Something broke on the server |
| 502 | An email (verification or reset code) couldn't be sent |

Controllers can let errors throw: Express 5 passes them to `middleware/errorHandler.js`, which sends the JSON response.

## Testing

**Automated tests** use a temporary in-memory database, so they never touch Atlas. They never send real email or call OpenStreetMap either: both are replaced with fakes.

```bash
npm test
```

The first run downloads a small MongoDB (about a minute).

**Bruno:** the collection is in `api-tests/` at the root of the repo. Open it in Bruno, choose the **Development** (localhost) or **Production** (live site) environment, and run the collection. Login uses the verified account in the environment (`loginUser` / `loginPassword`, the seed user `test`) and saves the token for the protected requests. Register creates a throwaway, unverified account that the email requests use; Bruno can't read the emailed code, so the code requests check the error cases.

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