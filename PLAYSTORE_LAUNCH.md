# Play Store Launch Tracker

**Assessed:** 2026-10-08 · **Updated:** 2026-10-14 · **Verdict:** ❌ Not ready to submit yet

Two apps ship as two separate Play listings:
- Customer app: `apps/customer`, "CareConnect", `com.careconnect.customer`
- Provider app: `apps/provider`, "CareConnect Provider", `com.careconnect.provider`

> ⚠️ Branding check: the code says **CareConnect** everywhere and never says "SafeCare".
> Pick the final name **before the first upload**, because the package names can't be changed afterwards.

Status key: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Phase 1: Blockers (Play review or user safety will fail without these)

- [~] **1.1 Real authentication.** ~~Signup is currently dummy (a name+phone hash).~~ **2026-10-14:** Both apps now call `signInAnonymously` (via `packages/shared/auth.ts`'s `ensureAuthenticatedUid()`) instead of hashing name+phone, so every user has a real Firebase Auth uid that security rules can check and that can't be guessed or impersonated by typing someone else's name/phone. Name/phone are now just profile fields, not identity material. **Still open:** this is anonymous auth, not phone-number-verified auth — there's no OTP step, so a user can still lose their account by uninstalling (no way to recover the same uid on a new device/install). Phone OTP (Firebase Auth phone sign-in) is the real fix and should still happen before launch, but anonymous auth was the unblocking prerequisite for 1.2 and is a big improvement over the hash.
- [~] **1.2 Firestore + Storage security rules.** `firestore.rules` and `storage.rules` are now written at the repo root, scoped to `request.auth.uid` (see file headers for the exact reasoning per collection/path). **Still open — these are NOT live yet:** there's no Firebase CLI configured in this repo, so they must be pasted by hand into Firebase Console → Firestore Database → Rules, and Firebase Console → Storage → Rules, for project `care-app-bd8e4`, then Publish. Until that's done, the Firestore/Storage project is still wide open. Also: any existing test data created under the old hash-based "auth" will become unreadable/unwritable once these rules go live (it was never written by a real uid) — fine to discard since it's test data, but worth knowing before publishing.
- [ ] **1.3 Stop leaking customer contact info.** "Available Jobs" downloads `customerName`/`customerPhone` before a caregiver accepts. Use a redacted summary doc or a Cloud Function (see STATUS.md "Privacy note"). *(Not started this session — next up.)*
- [ ] **1.4 Account deletion (Play policy).** Apps that let users create accounts must offer account deletion **in the app and through a web link**.
- [ ] **1.5 Google Maps API key.** Both `app.json` files still say `YOUR_GOOGLE_MAPS_API_KEY`, so maps will be blank or crash in a release build. Create the key, restrict it to the package name + SHA-1, and keep it out of git (use EAS secrets). *(Blocked on the user's Google Cloud account — can't be done from here.)*
- [x] **1.6 Fix the TypeScript error.** ~~`packages/shared/firestore.ts:390` passes a `Uint8Array` to `fetch` as the body~~. **2026-10-14:** fixed — the upload helper now slices to a proper `ArrayBuffer` before calling `fetch`.
- [~] **1.7 Session persistence.** The Firebase Auth *identity* now persists across restarts (anonymous auth uses `initializeAuth(..., { persistence: getReactNativePersistence(AsyncStorage) })`, so the same uid comes back instead of a new one). **Still open:** the app's Redux state (name, phone, profile) is not itself persisted — closing the app still loses that until signup/login screens re-fetch it. Needs `redux-persist` or an on-launch "restore profile from Firestore using the persisted uid" step.
- [x] **1.8 Commit the work.** **2026-10-14:** committed — 86 files, 29825 insertions (commit `d7ec769`), closing the gap between what was on disk and what was in git across sessions 8–13 plus the provider app and monorepo restructure.

## Phase 2: Build & release setup

- [ ] **2.1 Final app name + package IDs confirmed** (see the branding check above).
- [ ] **2.2 Real icons, adaptive icon and splash.** Both apps still use the default Expo template images, and the two icons are byte-identical. Remove the leftover `react-logo*.png` and `partial-react-logo.png`.
- [ ] **2.3 Set up EAS Build.** Run `eas build:configure` in each app, add `eas.json` with a `production` profile (AAB), and set `versionCode`.
- [ ] **2.4 App signing.** Use Play App Signing and let EAS manage the upload keystore. Back up the credentials.
- [ ] **2.5 Check the target SDK.** It must meet Play's current target-API requirement. Expo SDK 57 defaults should be fine, but confirm in the built AAB.
- [ ] **2.6 Clean up for production.** Remove or gate the `console.log` calls (about 20) and the debug logs in `request/[id].tsx` ("CANCEL BUTTON TAPPED"). Confirm the dev "Reset App" stays behind `__DEV__`.
- [ ] **2.7 Error handling.** Failed Firestore writes are only logged today. Show the user an error and offer a retry.
- [ ] **2.8 Crash reporting.** Add Sentry or Firebase Crashlytics.

## Phase 3: Testing

- [ ] **3.1 Retest the `ownerId` multi-user isolation** (pending since Session 3). Repeat after real auth lands.
- [ ] **3.2 Full end-to-end test on a real Android release build** (not Expo Go): customer books → provider accepts → on the way → arrived → in progress → completed, plus cancellations.
- [ ] **3.3 Provider app first device run.** STATUS.md says it hasn't been booted or tested yet.
- [ ] **3.4 Permission-denied paths.** Location denied, camera/photos denied, offline network.
- [ ] **3.5 Internal testing track** on Play: upload the AAB and test the install from Play.

## Phase 4: Play Console setup (per app)

- [ ] **4.1 Developer account.** One-time $25 fee plus identity verification. Choose a personal or organization account. An org account skips the closed-testing rule in 4.2 and fits a care business better.
- [ ] **4.2 Closed testing (personal accounts only).** You need ≥12 testers opted in for 14 consecutive days before you can apply for production.
- [ ] **4.3 Privacy policy URL**, hosted publicly. It must cover name, phone, location, ID documents, selfie/video and Firebase.
- [ ] **4.4 Data safety form.** Declare location, personal info (name, phone), photos/videos and government ID, plus the encryption-in-transit and deletion answers.
- [ ] **4.5 Permissions declarations.** Location is foreground only, so no background-location declaration is needed. Justify camera and microphone (provider app).
- [ ] **4.6 Content rating questionnaire.**
- [ ] **4.7 Target audience: 18+.**
- [ ] **4.8 App access.** Give the reviewers test login credentials or an OTP test number. This is required once real auth exists.
- [ ] **4.9 Health / category declarations.** This is a care service app, so answer the Health apps declaration accurately.
- [ ] **4.10 Store listing assets.** Short and full description, a 512×512 icon, a 1024×500 feature graphic, and at least 2 phone screenshots per app.

## Phase 5: Strongly recommended before public launch (not Play-required)

- [ ] **5.1 Terms of Service + caregiver agreement.** This is a care marketplace, so the liability and safety terms matter.
- [~] **5.2 Real caregiver verification / admin review flow.** **Correction 2026-10-14:** this is NOT a placeholder — `apps/provider/app/verify.tsx` + `VerificationUploads.tsx` already require a live selfie photo, a 1-minute intro video, and a government ID upload (via `expo-image-picker`, stored in Firebase Storage, gated by `storage.rules` above) as a mandatory step 2/2 of signup, flipping `verificationStatus` to `"pending"`. **Still open:** nothing currently reads `verificationStatus` and moves it from `"pending"` to `"verified"` — there's no admin console or reviewer flow to actually approve a caregiver, so every caregiver is permanently stuck at `"pending"` unless that status is set by hand in Firestore. Needs either a simple admin web view or a manual-for-now process documented for the user.
- [ ] **5.3 Push notifications.** Caregivers need to hear about new jobs and customers need status updates.
- [ ] **5.4 Payments** (if you charge in-app). Prices are estimates only today, and the commission model isn't decided.
- [ ] **5.5 Firestore doc IDs.** Replace `Date.now()` IDs with `doc()` auto-IDs.
- [ ] **5.6 Web build fix.** `react-native-maps` breaks on Expo web. This doesn't block Android.

---

## Already done ✅
- Core booking flow, edit/cancel, cost estimate, start date/time, recurring flag, saved addresses
- Real-time Firestore sync (both apps)
- Provider app: accept (transaction-safe), 7-step job lifecycle, earnings, history, settings, SOS, online/offline
- Customer↔caregiver contact sharing after acceptance
- Mandatory caregiver KYC uploads (selfie, intro video, government ID) — see 5.2, still needs an approval step
- Input validation across all entry points
- Android package names set; dependencies (`expo-location`, `react-native-maps`, `expo-image-picker`) now installed
- Real Firebase Auth identity (anonymous) replacing the old name+phone hash, with persistence
- `firestore.rules` / `storage.rules` written (not yet published to Firebase Console — see 1.2)
- Everything committed to git (see 1.8)

## Manual steps the user needs to do (nothing here can be done remotely)
1. Run `npm install` from the repo root — `packages/shared/package.json` now depends on `@react-native-async-storage/async-storage`, which isn't fetched yet.
2. Paste `firestore.rules` into Firebase Console → Firestore Database → Rules (project `care-app-bd8e4`) and click **Publish**.
3. Paste `storage.rules` into Firebase Console → Storage → Rules (same project) and click **Publish**.
4. Old test requests/caregivers created before this change (under the old hash-based "auth") will stop being readable/writable once the rules are published — expected, since they were never written by a real uid. Fine to ignore/delete if this is just test data.

## Suggested order
1.8 → 1.6 → 2.1 → 1.1 + 1.7 → 1.2 + 1.3 → 1.4 → 1.5 → 2.2–2.8 → Phase 3 → Phase 4 (start the 14-day closed test as early as possible)
