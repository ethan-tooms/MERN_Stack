# PinPoint mobile: screen inventory

Source: Figma file **PinPoint Mobile Design**, code layer "Add Shot Scorecard Saving".

- Clickable prototype: https://www.figma.com/proto/loNY0cv6787Rt6otbCAQIc/PinPoint-Mobile-Design?node-id=5-3
- Design file: https://www.figma.com/design/loNY0cv6787Rt6otbCAQIc/PinPoint-Mobile-Design?node-id=5-3

Purpose: lock down every screen's layout and behaviour **before** wiring anything, so the
API calls fall out of this list instead of being guessed.

Status key: **Designed** = built in Figma and interactive · **Stub** = button exists but shows an
alert / does nothing · **Missing** = no screen yet.

For each control, the right-hand column says what data it needs. ✅ = an existing backend route
already covers it. 🆕 = a new route is needed.

---

## 1. Login: ✅ Finalized

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Username + password fields | Sign in is disabled until both are filled; fake 0.7s delay, then goes to Courses | ✅ `POST /api/auth/login` `{ login, password }` → `{ token, user }` |
| Show password (eye) | Toggles visibility | none |
| Forgot? | Toast "Password reset link sent." | Not wired for the demo |
| Keep me signed in | Checkbox | Store token on device; ✅ `GET /api/auth/me` on launch |
| Create an account | Opens Register | none |

Removed: Continue with Apple / Google, Sign in with Face ID.

## 1b. Register: ✅ Finalized (new)

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Back arrow / "Already have an account? Sign in" | Back to Login | none |
| First name, Last name, Username, Email, Password, Confirm password | Inline errors: required, email needs `@`, password ≥ 6 characters, passwords must match | ✅ `POST /api/auth/register` `{ firstName, lastName, login, email, password }` → 201 `{ token, user }` |
| Show passwords | Toggles both password fields | none |
| Create account | Fake 0.7s delay, toast "Account created", then goes to Courses (signed in). **Not saved to the database yet.** | same as above |

## 2. Courses ("Where are you playing?"): ✅ Finalized

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Header "Good afternoon, Alex" + avatar | Avatar shows a toast | User's first name from login |
| Location | On first open, iPhone asks "Allow Pinpoint to use your location?". Denied → no nearby list; message "Turn on location to see courses near you, or search by name." | Phone GPS |
| Course list | **The 10 nearest golf courses from OpenStreetMap**, closest first. While loading: "Finding courses near you…" | 🔧 `GET /api/courses/nearby?lat&lng` (#5) |
| Search box | **Searches OpenStreetMap by course name.** Starts after 2 characters and a 300 ms pause in typing; partial words work ("tusc" → Tuscawilla Country Club). Results (up to 10, within ~60 mi, nearest first) replace the list under the title "Results for 'tusc'". Clearing the box brings back the 10 nearest. Empty: "No golf courses named 'xyz' near you." | 🆕 `GET /api/courses/search?q&lat&lng` (#6) |
| "10 courses nearby" + Sort: Distance / Your average / Name | Tap cycles the sort (applies to nearby and search results) | Client-side |
| Course cards | Name, distance (mi), city, then holes · par once known (otherwise just the city), "Played 6× · Last: Oct 18", Your avg badge or "Not yet played". Tap to select. | From #5 / #6. Badges are **calculated on the phone** from `GET /api/rounds` (see below). |
| Credit line | Small "© OpenStreetMap contributors" under the list (required by OpenStreetMap's license) | none |
| Start round at {course} (sticky green button) | Begins a fresh round on the selected course → Live Scoring. If the course's holes aren't loaded yet: "Loading scorecard…" first. | 🆕 `POST /api/rounds { courseId }` (#8), which loads holes from OpenStreetMap if needed |

Removed: the mini map (distance pins, "Using your location"), the chips (Nearby, Played before,
18 holes, 9 holes), the filter button / sheet (search radius, course access), and the tee sheet
(no tees stored on courses or rounds).

**Course badges (calculated on the phone):** when the screen loads, the app calls `GET /api/rounds`
(the user's rounds, also needed by the Rounds and Stats tabs), keeps `status: "completed"`, groups by
`courseId`, and calculates for each course:

| Badge | Calculation |
| --- | --- |
| Your avg | average `totalStrokes` (rounded) |
| Played N× | number of completed rounds |
| Last: {date} | latest `date` |
| Best: {score} | lowest `totalStrokes` |
| Not yet played | no completed rounds for that course |

No new fields, collections or routes. `GET /api/rounds` must return each round's `courseId`, `date`,
`status` and `totalStrokes`.

✅ Courses screen finalized. **Not yet in the Figma design:** location prompt, loading states, search results from OpenStreetMap and the credit line (the design still uses a fixed sample list).

## 3. Live Scoring (hole view): ✅ Finalized

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Header: course name + "Round in progress · 1:42" | Course name now comes from the course you started (was hard-coded "Pine Hollow Links · Blue tees"). Timer text is still static. | Round `courseName`, `startedAt` |
| Back | Hole > 1: previous hole. Hole 1: confirm "Leave this round? Scores for this round won't be kept." → Courses, round ended | 🆕 discard round (if rounds are saved server-side as they're played) |
| Hole number, Par, Yds | From hard-coded `holePars` in the design. HCP (hole handicap) **removed** | ✅ course `holes[].par` / `holes[].yards` (`GET /api/courses/:id`) |
| Recorded strokes / putts for hole | From logged shots + putts | Round hole data |
| ~~GPS panel: Front / Center / Back yardage~~ | **Removed.** | none |
| Hole preview card (below the scorecard strip; stretches to fill all remaining space, with Log shot / Next pinned to the bottom of the screen) | **Placeholder**: a generic hole drawing with "Hole N · Par · yds" and "Hole map coming soon". Changes with the selected hole. Marked in code (`HolePreview` in `App.tsx`) as the spot for the real OpenStreetMap hole layout later. | Par / yards from the course. Future: OSM geometry imported into `courses` (see DATA_MODEL.md) |
| Front 9 / Back 9 strip, "+2 thru 7" | Tapping any hole **only switches to that hole** (it no longer opens the shot logger). The FRONT 9 / BACK 9 ⇄ label toggles which nine is shown, and follows the current hole. | Round scores |
| Log shot | **The only way** to open the shot logger for the current hole | none |
| Next · Hole N → / Finish round | Next hole. On hole 18 the button is **Finish round**, which ends the round the same way as End round (no confirm) | 🆕 finish round |
| ••• Round options sheet | Three options (Add player, Pause round and Jump to hole **removed**): | |
| → View full scorecard | Sheet with Front and Back 9 tables: Par / Score / Putts per hole, OUT / IN totals, and "Total 84 · +12 thru 18". Tapping a hole number jumps to that hole. | Round scores + putts (already loaded) |
| → End round | Confirm "End round and save it? N of 18 holes scored." → Courses with toast "Round saved · 84 (+12) thru 18". With no holes scored: "Round ended · nothing to save". | 🆕 finish round: set `status: "completed"`, `finishedAt`, totals |
| → Discard round (red) | Confirm "Discard this round? All scores and shots will be deleted." → Courses with toast "Round discarded" | 🆕 delete round |

✅ Live Scoring finalized.

## 4. Shot logger: ✅ Finalized

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Hole map (top) | **Placeholder** drawing with "Hole map coming soon". Tap-to-place ball, GPS chip and map/satellite toggle **removed**. No shot position is saved. Back ‹ returns to Live Scoring. | Future: OSM hole layout (see HolePreview) |
| "Shot N · Log at your ball" + "N logged" | Subtitle: "Reached your ball? Pick the club and result for shot N." The golfer logs each shot **after walking to the ball**, before hitting the next one. | none |
| Club chips | Scrolling row from **the user's bag** (placeholder `defaultBag`: Driver, 3W, 5W, 4H, 5i–9i, PW, GW, SW, LW). Later edited on the Profile tab. | 🆕 `users.bag` (string array), returned by login / `GET /api/auth/me`, updated by `PATCH /api/users/me` |
| Result chips | Pure, Fade, Draw, Fat, Thin | Stored on each shot |
| Putts − / + | Count for this hole | Hole putts |
| Log shot N | Adds `{ club, result, location, videoUrl? }` to this hole. **`location` = phone GPS `{ lat, lng, accuracy }` at the moment of logging = where shot N finished** (and shot N+1 starts). Saved silently; if location is off, the shot still logs without it. | 🆕 add shot to the round's hole |
| 🎥 Record swing video | Record **at the swing** (auto-stops at 10 s). Recording no longer logs a shot: a dashed bar shows "Swing video ready · saves with shot N" with ▶ preview and × remove. The clip is attached when you tap Log shot at the ball, then shows "Uploading video…" (simulated `uploadVideo`). | 🆕 `POST /api/rounds/:id/holes/:hole/shots/:shotId/video` (multipart, field `video`) → `{ videoUrl }` |
| Logged shots list | Club and result. Shots without video show "Saved"; recorded shots show a ▶ play button that opens a player sheet ("Shot 2 · 7i", video with controls, "Hole 1 · Fade"). | Round hole shots (`videoUrl`) |
| Update scorecard · N strokes | strokes = shots + putts → back to Live Scoring | 🆕 save hole `{ strokes, putts }` |

**Video:** ✅ compress on the phone (720p, max 10 s ≈ 1–3 MB, e.g. `react-native-compressor`), then upload. The server stores the file (disk or cloud storage) and saves only its URL on the shot, never the video itself in MongoDB.

**Fairways / GIR:** ✅
- **GIR** is calculated from the scorecard: strokes − putts ≤ par − 2. Nothing extra stored.
- **Fairway hit** is calculated later from the GPS saved on each shot: **shot 1's location** (logged at the ball, so it's where the tee shot came to rest) inside the hole's fairway outline from OpenStreetMap. Shot distances = distance between consecutive shot locations (shot 1 from the tee box). Until the OSM import exists, Fairways % can't be shown.

✅ Shot logger finalized.

## 5. Stats ("Your game"): ✅ Finalized (numbers are sample data in the design)

All numbers are **calculated on the phone** from the user's completed rounds (`GET /api/rounds`), the same request the Courses badges use. Nothing extra is stored.

| Element | Behaviour in Figma | Calculation |
| --- | --- | --- |
| Range dropdown | Last 5 / 10 / 20 rounds, This year, All time. Every number below covers the chosen range. | Filter rounds by count or `date` |
| Avg score card (full width) | "88.4 · Best 82 · Pine Hollow" | Average / lowest `totalStrokes` (+ that round's course) |
| Last 10 rounds chart | Bar per round, latest highlighted, dashed average line; tap a bar for score + date | Latest 10 `totalStrokes` with `date` |
| Fairways tile | **Placeholder**: "–" and "Coming soon" (dashed, not tappable) | Later: shot 1 GPS inside the OSM fairway outline |
| GIR tile | % with change vs previous period | Holes where strokes − putts ≤ par − 2 |
| Putts / round tile | Average with change | Sum of hole putts per round |
| Scoring by par card | Par 3s / Par 4s / Par 5s: average strokes per hole and "+0.4 vs par" (amber when more than half a stroke over) | For each hole in the range's rounds with a score: group `strokes` by the hole's `par`, average each group |
| Recent rounds list | Course, date, holes, score, ±par | Latest rounds |

Removed: **Handicap index** card (would need course rating / slope) and the "Strokes gained, club distances & more on desktop" link.

## 6. Rounds tab: ✅ Designed (new)

### Rounds list ("Your rounds")

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Header + "N rounds" | Count of saved rounds | none |
| Round rows | Course, date · holes played · putts, total score, ±par. Newest first. Tap → Round detail. | ✅ `GET /api/rounds` (completed rounds, newest first) |
| Empty state | "No rounds yet · Start a round from the Play tab." | none |
| Bottom nav | **Rounds tab now opens this screen** (was an alert) | none |

Ending a round (End round / Finish round) adds it to the top of this list. In the design the history is
in memory (two sample rounds + rounds ended this session); later it comes from the server.

### Round detail

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| ‹ back, course name, date · holes | Back → Rounds list | Round `courseName`, `date` |
| Score / vs par / putts tiles | Totals for the round | Calculated from hole scores |
| Scorecard | Same Front / Back 9 table as Live Scoring's full scorecard (shared `ScoreTable`), read-only | Round `score[]` |
| Shots by hole | For each played hole: "Hole 1 · Par 4 · 5 strokes · 2 putts" and chips "1. Driver · Draw"; chips with a video have a ▶ that opens the player | Round hole shots (`club`, `result`, `videoUrl`) |
| Delete round | Confirm "Delete this round? This can't be undone." → Rounds list, toast "Round deleted" | ✅ `DELETE /api/rounds/:id` (in the web client, not built on the backend) |

Needs one more request: ✅ `GET /api/rounds/:id` (or reuse the list data, since rounds are small).

## 7. Profile tab: ✅ Designed (new)

Opened from the **Profile** tab or the **avatar (AM)** on the Courses screen.

| Element | Behaviour in Figma | Data / API |
| --- | --- | --- |
| Header | Initials avatar, full name, @username | ✅ `GET /api/auth/me` |
| Account card | **Read-only by default**: First name, Last name, Username, Email, Phone shown as text ("Not set" if empty). **Edit profile** button turns the fields into inputs (Username stays locked) with **Cancel** (discards edits) and **Save changes** (enabled only after an edit; email must contain `@`). **Phone is auto-formatted as `(xxx) xxx-xxxx`** while typing (digits only, max 10; pasted `407.555.0100` becomes `(407) 555-0100`); a partial number shows "Enter a 10-digit phone number." Phone can be left empty. Saving shows "Profile saved" and returns to read-only. | ✅ `PATCH /api/users/me` `{ firstName, lastName, email, phone }` (built) |
| My bag | "N / 14 clubs". Grid of every club (Driver, 3W, 5W, 7W, 3H–5H, 3i–9i, PW, GW, SW, LW); tap to add / remove. Max 14 ("A bag holds 14 clubs at most."), min 1. **The Shot logger's club chips use this bag**, in this order. | 🆕 `users.bag` (string array): returned by `GET /api/auth/me`, saved with `PATCH /api/users/me` `{ bag }` |
| Log out | Confirm "Log out of Pinpoint?" → Login screen, toast "Logged out" | Client only: delete the saved token |

## Bottom nav

Play · Rounds · Stats · Profile. ✅ **Play only ever opens the Courses list**: it never starts or
resumes a round. The only way to begin a round is the green **Start round at …** button → tee
sheet → **Start round · {tee} tees**, which always starts a fresh round (hole 1, empty scorecard).
The bottom nav is shown on Courses and Stats, not during Live Scoring or the Shot logger.

---

## Backend facts that affect the screens

- Login uses `login` (username) + password, not email.
- Courses come from **OpenStreetMap** (nearest 10 and name search), cached in MongoDB with holes `{number, par, yards}`. **No tees, rating/slope or green coordinates.** Some courses have no hole data in OpenStreetMap (open decision in API_REQUESTS.md).
- Round model exists (`score[].swing[]` with club / swingType / video), but **no routes are built** for rounds or stats yet.
- The web app already calls `GET/POST /api/rounds`, `GET/DELETE /api/rounds/:id`, so mobile should reuse that shape.
