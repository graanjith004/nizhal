# Play Store Launch Tracker

**Assessed:** 2026-10-08 · **Verdict:** ❌ Not ready to submit yet

Two apps ship as two separate Play listings:
- Customer app: `apps/customer`, "CareConnect", `com.careconnect.customer`
- Provider app: `apps/provider`, "CareConnect Provider", `com.careconnect.provider`

> ⚠️ Branding check: the code says **CareConnect** everywhere and never says "SafeCare".
> Pick the final name **before the first upload**, because the package names can't be changed afterwards.

Status key: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Phase 1: Blockers (Play review or user safety will fail without these)

- [ ] **1.1 Real authentication.** Signup is currently dummy (a name+phone hash). Anyone who types another person's name and phone sees that person's bookings. Use Firebase Auth with phone OTP in both apps.
- [ ] **1.2 Firestore + Storage security rules.** Without rules, anyone holding the (public) API key can read or write every request, phone number and caregiver ID document. Lock everything to `request.auth.uid`, and give caregivers only the access they need.
- [ ] **1.3 Stop leaking customer contact info.** "Available Jobs" downloads `customerName`/`customerPhone` before a caregiver accepts. Use a redacted summary doc or a Cloud Function (see STATUS.md "Privacy note").
- [ ] **1.4 Account deletion (Play policy).** Apps that let users create accounts must offer account deletion **in the app and through a web link**.
- [ ] **1.5 Google Maps API key.** Both `app.json` files still say `YOUR_GOOGLE_MAPS_API_KEY`, so maps will be blank or crash in a release build. Create the key, restrict it to the package name + SHA-1, and keep it out of git (use EAS secrets).
- [ ] **1.6 Fix the TypeScript error.** `packages/shared/firestore.ts:390` passes a `Uint8Array` to `fetch` as the body, and both apps fail `tsc`.
- [ ] **1.7 Session persistence.** Closing the app logs the user out and wipes their data. Firebase Auth persistence (AsyncStorage) fixes most of this.
- [ ] **1.8 Commit the work.** There are 41 uncommitted changes. The last commit is "before monorepo restructure", so the monorepo, the provider app and sessions 8–13 aren't saved in git.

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
- [ ] **5.2 Real caregiver verification / admin review flow.** KYC is currently a placeholder.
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
- Input validation across all entry points
- Android package names set; dependencies (`expo-location`, `react-native-maps`, `expo-image-picker`) now installed

## Suggested order
1.8 → 1.6 → 2.1 → 1.1 + 1.7 → 1.2 + 1.3 → 1.4 → 1.5 → 2.2–2.8 → Phase 3 → Phase 4 (start the 14-day closed test as early as possible)
