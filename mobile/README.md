# PinPoint iPhone app

React Native app built with [Expo](https://docs.expo.dev/) (SDK 58), run on an iPhone through Xcode.
Screens follow the Figma design: [prototype](https://www.figma.com/proto/loNY0cv6787Rt6otbCAQIc/PinPoint-Mobile-Design?node-id=5-3).

**Connected to the backend:** Login, Register and "Keep me signed in" use the real API
(`POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`), so accounts are real MongoDB users.
**Still sample data** (`src/data/sample.ts`): courses, rounds, stats and profile edits, until those
backend routes are built. The request functions for every route are ready in `src/api/`
(see `docs/API_REQUESTS.md`).

## Which server it talks to

By default the app uses the live API at `https://mern.pinpointgolf.xyz`. To use a backend running on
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

- Talking to the backend for everything except sign-in (switch each remaining action in
  `src/state/app-state.tsx` to its `api.*` call as the routes are built)
- Phone GPS for nearby courses and shot locations (`expo-location`)
- Swing video recording and upload (`expo-camera`, compression)
- Real hole maps from OpenStreetMap (placeholders are marked in the code)
