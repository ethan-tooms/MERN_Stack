# MERN_Stack
Repo for MERN project

```
backend/     Express + MongoDB API (port 5000)
web/         PinPoint web app: React + Vite + Tailwind (port 5173)
mobile/      PinPoint mobile app (coming later)
api-tests/   Bruno API tests
```

## Mobile app design

- **Clickable prototype:** [PinPoint Mobile Design (prototype)](https://www.figma.com/proto/loNY0cv6787Rt6otbCAQIc/PinPoint-Mobile-Design?node-id=5-3): tap through the app in your browser.
- **Design file:** [PinPoint Mobile Design (Figma)](https://www.figma.com/design/loNY0cv6787Rt6otbCAQIc/PinPoint-Mobile-Design?node-id=5-3)
- Anyone with these links can view them (choose "Continue as guest" if Figma asks you to sign in).
- Screen-by-screen behaviour: [docs/SCREENS.md](docs/SCREENS.md). API requests the app sends: [docs/API_REQUESTS.md](docs/API_REQUESTS.md).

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
- While `npm run dev` is running, saving any file in `web/src` updates the page in the browser automatically. If it ever looks stuck, press Ctrl+F5. Changes to `.env` need a restart: Ctrl+C, then `npm run dev` again.

## Deploying the web app

Live site: https://mern.pinpointgolf.xyz

The droplet serves the built web app from `/var/www/pinpoint`. Apache sends `/api/...` requests to the backend on port 5000 and everything else to the web app. The site config is `/etc/apache2/sites-available/000-default-le-ssl.conf` (HTTPS) and `000-default.conf` (redirects to HTTPS).

### Push your changes to the live site

From the `web` folder, every time:

```
npm run build
rsync -az --delete dist/ root@mern.pinpointgolf.xyz:/var/www/pinpoint/
```

Then reload https://mern.pinpointgolf.xyz with **Ctrl+F5**. Apache doesn't need a restart for web app changes.

- If `rsync` isn't installed: `sudo apt install -y rsync`, or use `scp -r dist/* root@mern.pinpointgolf.xyz:/var/www/pinpoint/`.
- Keep the slash after `dist/`: it copies what's inside `dist` instead of creating `/var/www/pinpoint/dist`.
- Deploy from an up-to-date `main` (`git pull` first), so you don't overwrite a teammate's changes with an older build.

### Checking a deploy

- https://mern.pinpointgolf.xyz/api/health should show `{"status":"ok"}`.
- Log in, then open the browser's Network tab (F12): the login request should go to `https://mern.pinpointgolf.xyz/api/auth/login` and return 200.
- Open another page and press F5: it should reload normally, not show "Not Found".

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