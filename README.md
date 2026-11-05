# MERN_Stack
Repo for MERN project

```
backend/     Express + MongoDB API (port 5000)
web/         PinPoint web app: React + Vite + Tailwind (port 5173)
mobile/      PinPoint mobile app (coming later)
api-tests/   Bruno API tests
```

## Web app setup

```
cd web
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Start the backend first (below) so login works.

- `VITE_API_URL` in `web/.env` points the app at the backend.
- Routes the backend hasn't built yet (courses, rounds, profile) fall back to local demo data automatically, so the UI keeps working while they're built. See `web/docs/API.md` for the routes and request bodies the web app expects.
- To run the web app with no backend at all, set `VITE_USE_MOCK=true`.

## Backend setup

```
cd backend
npm install
```

Create `backend/.env`:

```
MONGODB_URI="<Atlas connection string>/pinpoint"
JWT_SECRET="<long random string>"
```

Run:

```
npm start
```

Runs on port 5000. UCF Wi-Fi blocks Atlas (port 27017), so use a hotspot or off-campus network.

## API endpoints

| Method | Endpoint | Body (JSON) | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | none | 200 `{ status: "ok" }` | none |
| POST | `/api/register` | `firstName`, `lastName`, `login`, `password`, `email` | 201 `{ message }` | 400 missing fields, 409 login taken, 500 |
| POST | `/api/login` | `login`, `password` | 200 `{ message, token, user }` | 400 missing fields, 401 invalid login or password, 500 |

Seeded test users: `johnaedo` and `test`, password `COP4331`.