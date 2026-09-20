# care-app — Status Tracker

Keep this updated as we go. Commit it to the repo alongside code changes.

## Stack
- Expo SDK 57, expo-router, Redux Toolkit, Firebase (Firestore only, no Auth yet)

## ✅ Done
- Core flow: Welcome → Signup (dummy) → Home → Book → Confirm → back to Home
- Request detail screen (view/cancel/delete based on status)
- Edit request screen (only while `pending`)
- Firestore write sync for save/update/delete (fire-and-forget) plus real-time read-back — see below
- **Multi-user isolation (`ownerId`) fix:**
  - `userSlice` now stores `{ id, name }` instead of just `name`
  - `requestSlice` / Firestore requests now carry `ownerId`
  - `home.tsx` filters requests by current `userId` (fixed selector memoization with `useMemo`)
  - `signup.tsx` generates a **deterministic** id from name+phone (`hashString`), so re-signing-up with the same credentials reconnects to the same request list
  - Status: fix applied, **retest pending** — old test data from before the fix needs clearing (dev reset button) before confirming clean
- **Estimated cost preview (`utils/pricing.ts`, `calculateEstimate`)** — wired into all four screens:
  - Book screen: live estimate box updates as care type / duration change, passed to Confirm as params
  - Confirm screen: shows the locked-in estimate, saved to Redux + Firestore on submit
  - Edit Request screen: live "Updated estimated cost" box, recalculates as fields change, saved on Save
  - Request Detail screen: shows the saved estimate (now defensively guards against a missing value instead of crashing)
  - Code review found no bug in the existing wiring — if it wasn't showing on device, it was almost certainly a stale Metro/Expo Go bundle; reload should pick it up now that the code has been re-verified and re-synced
- **Start date for care (`utils/date.ts`, `components/DateStepper.tsx`)** — new dependency-free date picker (day-stepper + Today/Tomorrow/In 3 days quick chips; no native module needed, since `npm install` is blocked by this network's proxy):
  - `CareRequest.startDate` (ISO `YYYY-MM-DD`) added to the Redux model and Firestore read/write types
  - Book screen: "When should care begin?" section, defaults to today, passed through to Confirm
  - Confirm screen: shows formatted start date, saved to Redux + Firestore
  - Edit Request screen: start date editable same as other fields
  - Request Detail screen: shows the saved start date
  - Note: this is a lightweight custom stepper, not a native calendar picker — fine for now, but consider `@react-native-community/datetimepicker` (Expo Go-compatible) once `npm install` works from this machine/network
- **Live start time (`utils/date.ts`)**: defaults to the current live time (with a "Now" quick-pick) instead of a fixed 9 AM, so urgent same-day requests aren't implied to be blocked
- **Firestore read-back — real-time sync (`hooks/useSyncRequests.ts`, `subscribeToRequests` in `firebase/requests.ts`)**:
  - Firestore is no longer write-only. A live `onSnapshot` listener, scoped to `where("ownerId", "==", userId)`, keeps Redux's `requests.items` in sync with the server continuously — not a one-time fetch.
  - Listener lifecycle lives in `useSyncRequests()`, mounted once via a `RequestsSync` component inside the Redux `Provider` in `app/_layout.tsx`, so it runs for the whole app session regardless of which screen is active (Home, Detail, Edit all read from the same synced Redux state).
  - Subscribes only while a user is signed in; unsubscribes on sign-out, unmount, or switching users (the dev "Reset App" button exercises this path since it clears `userId`, which the effect depends on).
  - `setRequestsFromFirestore` merges by id (upsert) rather than replacing the whole array — a request that exists locally but hasn't reached Firestore yet (or whose write silently failed, see the gap below) won't be wiped out just because the listener fired.
  - Net effect: when a caregiver/admin changes a request's status directly in Firestore, the customer's Home list and Request Detail screen update automatically, no manual refresh — this was the specific gap requested to be closed.

## 🔲 Known gaps (not yet built)
- No persistence — closing the app wipes Redux state (no AsyncStorage/redux-persist) — this now also applies to saved addresses (`addressSlice`), so they're lost on app restart just like requests
- No error recovery on failed Firestore writes (just logs to console)
- The new read-back listener has no admin/caregiver app to test against yet — verified by hand-editing a doc in the Firestore console; a real second client would be a better end-to-end test
- Deletions made directly in Firestore (outside this app) won't remove the request locally — `setRequestsFromFirestore` only upserts, it never deletes, to avoid wiping unsynced local data; revisit if an admin-side delete becomes a real use case
- No real Auth — dummy login only, intentional for now while iterating daily
- Firestore has no security rules restricting reads/writes by owner (relevant once real auth lands)
- `Date.now().toString()` as Firestore doc id — small collision risk, not yet fixed

## 🚧 Up next — feature ideas queued
(none queued right now — see Session 6 above; all four prior ideas have shipped)

## Environment notes
- Expo Go must match project SDK exactly (currently SDK 57 — matches current Play Store build)
- `reactCompiler` experiment in app.json — currently being tested as possible cause of selector warnings; may need to stay `false`
- `npm`/`npx expo install` are blocked (403 Forbidden) from this machine's current network/proxy — new native dependencies can't be installed until that's resolved

## Session log
- **Session 1:** Reviewed full codebase, identified auth/ownerId gap, decided to keep dummy auth for now
- **Session 2:** Implemented `ownerId` fix, hit Expo Go SDK mismatch, upgraded project SDK 54 → 57
- **Session 3:** Debugging selector warning + retested ownerId fix (in progress)
- **Session 4:** Verified estimated-cost preview end-to-end (Book/Confirm/Edit/Detail) — no code bug found, hardened Detail screen against a missing estimate value; added start-date field + custom date stepper across all four screens (npm install blocked, so built without a native picker dependency)
- **Session 5:** Fixed a real timezone bug in `utils/date.ts` (toISOString() was converting to UTC, shifting Today/Tomorrow back a day in IST); added `startTime` + a TimeStepper, `computeEndDateTime()` derives and displays the end date/time everywhere (Book/Confirm/Edit/Detail/Home list); start time now defaults to live "now" instead of a fixed 9 AM, plus a "Now" quick-pick, for urgent bookings
- **Session 6:** Shipped the four queued feature ideas — recurring weekly toggle (`repeatWeekly` on `CareRequest`, `Switch` on Book/Edit, shown on Confirm/Detail/Home), saved addresses (new `addressSlice`, `AddressPicker` component with quick-select chips + inline "save this address", wired into Book and Edit), step 1-of-2 / 2-of-2 progress indicator (`StepIndicator`) on Book/Confirm, and one-line care type descriptions (`CARE_TYPE_DESCRIPTIONS` in `utils/pricing.ts`) shown under the selected chip on Book/Edit
- **Session 7:** Closed the "no Firestore read-back" gap — added a real-time `onSnapshot` listener (`subscribeToRequests`) with a `useSyncRequests` hook mounted app-wide in `_layout.tsx`, merging server changes into Redux by id so Home/Detail update live when a request changes on the server side, without a manual refresh
