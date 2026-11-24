# PinPoint iPhone app

React Native app built with [Expo](https://docs.expo.dev/) (SDK 58), run on an iPhone through Xcode.
Screens follow the Figma design: [prototype](https://www.figma.com/proto/loNY0cv6787Rt6otbCAQIc/PinPoint-Mobile-Design?node-id=5-3).

**Everything is saved on the backend** (request functions in `src/api/`, see `docs/API_REQUESTS.md`):

- **Account:** Login, Register and "Keep me signed in" (`/api/auth/*`); profile and bag edits
  (`PATCH /api/users/me`).
- **Courses:** the phone's location for the 10 nearest courses (`GET /api/courses/nearby`) and search
  by name (`GET /api/courses/search`, which also looks the name up in OpenStreetMap).
- **Rounds:** start (`POST /api/rounds`), log shots and save holes as you play, finish, discard and
  delete. The Rounds and Stats tabs load the user's finished rounds (`GET /api/rounds?status=completed`)
  after sign-in, and Stats is calculated on the phone from them.
- **Swing videos:** the camera button in the shot logger records up to 10 s for the next shot. It
  uploads once that shot is logged (`POST /api/rounds/:id/holes/:n/shots/:shotId/video`). Shots with
  a video show a **Swing** button (shot logger) or a green chip (round detail) that plays it, with a
  slow-motion toggle.

### Swing video size and quality

The camera records straight to the final file: **HEVC 1080p at 4 Mbps, at most 10 s, about 5 MB**
(`src/lib/video.ts`). That file is uploaded as it is, so there's no second compression pass and no
quality lost to re-encoding. The server keeps at most 500 MB of videos per user and refuses uploads
when it has under 2 GB free (`backend/utils/videos.js`). The simulator has no camera, so recording
has to be tried on a real iPhone.

Shots, hole scores and bag changes show at once and are then confirmed by the server. If the server
refuses or can't be reached, the change is undone and a message says why. Finishing, discarding or
deleting a round waits for the server, so nothing is lost when the connection drops.
`src/data/sample.ts` is only used for the default bag now.

## Which server it talks to

By default the app uses the live API at `https://pinpointgolf.duckdns.org` (the droplet that
GitHub Actions deploys to on every push to `main`). To use a backend running on
your laptop instead, start the app with:

```bash
EXPO_PUBLIC_API_URL=http://<your-laptop-ip>:5050 npx expo run:ios --device
```

Use your laptop's Wi-Fi IP address (the phone can't reach `localhost`), and a port other than 5000:
on a Mac, port 5000 is taken by AirPlay Receiver (`PORT=5050 npm run dev` in `backend/`).

## Run it on your iPhone

One-time setup:

1. Install **Xcode** from the Mac App Store, open it once, and sign in under
   **Xcode → Settings → Accounts** with your Apple ID (a free one works).
2. On the iPhone: **Settings → Privacy & Security → Developer Mode → On** (the phone restarts).
3. Plug the iPhone into the Mac with a cable and tap **Trust** on the phone.

Then, from this folder:

```bash
npm install
npx expo run:ios --device
```

Pick your iPhone from the list. The first build takes several minutes. This creates the `ios/`
folder (it's generated, so it isn't committed) and installs **PinPoint** on the phone.

If the build stops with a **signing** error: open `ios/PinPoint.xcworkspace` in Xcode, select the
**PinPoint** target → **Signing & Capabilities**, set **Team** to your Personal Team, then press ▶ Run.
If Xcode says the bundle identifier is taken, change `ios.bundleIdentifier` in `app.json`
(e.g. `com.yourname.pinpoint`) and run `npx expo run:ios --device` again.

The first time the app opens, iOS may block it: **Settings → General → VPN & Device Management →
your Apple ID → Trust**.

With a free Apple ID the install **expires after 7 days**. Re-run the command shortly before the demo.

While the app is running from your Mac, saving a file updates the phone instantly.

## Preview in a browser

```bash
npm run web
```

Opens at http://localhost:8081. Good for checking layout; the camera and GPS need the phone.

## Checks

```bash
npm run typecheck
npx eslint src
```

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/app/` | One file per screen (Expo Router): `index` (Login), `register`, `courses`, `scoring`, `shots`, `rounds`, `round/[id]`, `stats`, `profile` |
| `src/components/ui.tsx` | Shared pieces: buttons, fields, cards, bottom tabs, sheet, pop-up message, scorecard table, hole drawing |
| `src/state/app-state.tsx` | App state and actions. Each action notes the API request it becomes (#1–#15) |
| `src/data/sample.ts` | Sample courses (the 10 nearest to UCF from OpenStreetMap), user and rounds |
| `src/api/` | Typed functions for every API request, ready for when the backend is built |
| `src/lib/golf.ts` | Score totals, stats, phone formatting |
| `src/theme.ts` | Colors and fonts from the Figma design |

## Not built yet

- Resuming a round after the app is closed mid-round (the in-progress round stays on the server,
  but the app doesn't offer to continue it yet)
- Changing an estimated par (holes OpenStreetMap had no par for start at 4)
- Phone GPS for shot locations (`expo-location` is installed and used for nearby courses)
- Adding a swing video to a shot that's already logged (today it's recorded before **Log shot**)
- Retrying a swing video upload that failed (the shot is kept without its video)
- Real hole maps from OpenStreetMap (placeholders are marked in the code)
