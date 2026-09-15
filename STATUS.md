# care-app — Status Tracker

Keep this updated as we go. Commit it to the repo alongside code changes.

## Stack
- Expo SDK 57, expo-router, Redux Toolkit, Firebase (Firestore only, no Auth yet)

## ✅ Done
- Core flow: Welcome → Signup (dummy) → Home → Book → Confirm → back to Home
- Request detail screen (view/cancel/delete based on status)
- Edit request screen (only while `pending`)
- Firestore write sync for save/update/delete (fire-and-forget, not read back yet)
- **Multi-user isolation (`ownerId`) fix:**
  - `userSlice` now stores `{ id, name }` instead of just `name`
  - `requestSlice` / Firestore requests now carry `ownerId`
  - `home.tsx` filters requests by current `userId` (fixed selector memoization with `useMemo`)
  - `signup.tsx` generates a **deterministic** id from name+phone (`hashString`), so re-signing-up with the same credentials reconnects to the same request list
  - Status: fix applied, **retest pending** — old test data from before the fix needs clearing (dev reset button) before confirming clean

## 🔲 Known gaps (not yet built)
- No persistence — closing the app wipes Redux state (no AsyncStorage/redux-persist)
- No Firestore read-back — Firestore is currently write-only, not the real source of truth
- No error recovery on failed Firestore writes (just logs to console)
- No real Auth — dummy login only, intentional for now while iterating daily
- Firestore has no security rules restricting reads/writes by owner (relevant once real auth lands)
- `Date.now().toString()` as Firestore doc id — small collision risk, not yet fixed

## 🚧 Up next — feature ideas queued
- [ ] Estimated cost preview on Book screen (care type × duration)
- [ ] Date/time picker for care start (currently only duration, no start date)
- [ ] Recurring requests ("repeat weekly" toggle)
- [ ] Saved addresses (pick from list instead of retyping)
- [ ] Progress indicator (step 1-of-2) on Book/Confirm
- [ ] Care type descriptions under each chip

## Environment notes
- Expo Go must match project SDK exactly (currently SDK 57 — matches current Play Store build)
- `reactCompiler` experiment in app.json — currently being tested as possible cause of selector warnings; may need to stay `false`

## Session log
- **Session 1:** Reviewed full codebase, identified auth/ownerId gap, decided to keep dummy auth for now
- **Session 2:** Implemented `ownerId` fix, hit Expo Go SDK mismatch, upgraded project SDK 54 → 57
- **Session 3:** Debugging selector warning + retested ownerId fix (in progress)