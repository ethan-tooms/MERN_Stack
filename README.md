# MERN_Stack
Repo for MERN project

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