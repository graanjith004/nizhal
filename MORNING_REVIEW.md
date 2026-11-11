# Launch review (updated 2026-11-11)

Branch `overnight/2026-11-08`, pushed to GitHub, **not merged to main**. All four builds were made from this branch.

## 0. Public URLs (live)

- Privacy: https://careconnect-prod-ed63b.web.app/privacy
- Terms: https://careconnect-prod-ed63b.web.app/terms
- Account deletion: https://careconnect-prod-ed63b.web.app/account-deletion

## 1. Download links

**Test APKs** (install on your phone; they use the TEST Firebase project and install as "CareConnect (Test)"):
- Customer APK: https://expo.dev/artifacts/eas/Mp5qxNlKt9fUiTcnZXK-8nfcBI-7q1F800toABHR7fk.apk
- Provider APK: https://expo.dev/artifacts/eas/a0W7e-2L774O-ix7CJkucJ28aSUgOS2e5pL5gKDprWY.apk

**Play AABs** (upload to Play Console; they use the PROD Firebase project):
- Customer AAB (`com.careconnect.customer`): https://expo.dev/artifacts/eas/-qzhMVDrYSIEvb_UeD6AL_c5HvH5X_hGT1FH-QjEUFg.aab
- Provider AAB (`com.careconnect.provider`): https://expo.dev/artifacts/eas/xzWkuFm_aXfJ19RY6CahFt358_fY8BUM6BI__oyQ4XY.aab

Build pages (QR codes, logs): https://expo.dev/accounts/raanjith/projects/care-app/builds and https://expo.dev/accounts/raanjith/projects/careconnect-provider/builds

EAS holds the signing keystores. When Play Console asks, choose Play App Signing and upload the AAB as it is.

**Nobody has run these builds on a phone yet.** Install the two APKs and do the test in section 2 before uploading the AABs. The release builds use code shrinking (R8) for the first time, so a crash on launch is the thing to look for.

**Known limits of these builds**
- No Google Maps key was set, so the apps show the address with an "Open in Google Maps" button instead of a map. Add `GOOGLE_MAPS_API_KEY` in EAS and rebuild to get maps.
- **Production caregiver uploads will fail** until the PROD project has a Storage bucket. Firebase needs the Blaze plan for that. Upgrade PROD, click Get started under Storage, then run `npx firebase deploy --only storage -P prod --account raanjith004@gmail.com`. The test APKs are not affected.
- Push notifications are not live (Cloud Functions need Blaze too).

## 2. 15-minute phone test (Expo Go or the APKs)

ChatGPT wrote a general smoke test in `handoff/chatgpt/morning-checklist.md`. Extra things to check from tonight's changes:
1. Customer: Book → Confirm. Check the price breakdown and the line "pay your caregiver by cash/UPI". The Confirm button should show a spinner. Turn on airplane mode and confirm: after 15 s you should see "We couldn't send your request" and a retry.
2. Customer: open a booking. Check the status timeline, and that the call hint shows before acceptance.
3. Provider: go online. The job card should show "Estimated earnings". Accept the job, then go through the status steps, and note the haptic buzz on each step.
4. Provider Settings → upload the intro video. A video over 30 MB should show a friendly "file too large" message.
5. Both apps: Delete my account (customer: Home footer; provider: Settings). Check the forgot-password button, the active-job refusal, and that completed jobs stay but show "Deleted user".
6. SOS: open the SOS dialog on a job and cancel it. **Do not place a real call.**

## 3. What changed tonight

**Blockers**
- Account deletion: pending bookings are cancelled and their `openJobs` copy removed. It is refused while a job is active. Completed jobs are kept and anonymized. Storage files and the profile (including the push token) are deleted, and the login is deleted last. It is safe to retry.
- Ratings are kept. They hold only stars, a short comment and internal ids, with no names.
- `storage.rules`: images ≤ 5 MB, video ≤ 30 MB, content-type and filename checks, plus an app-side size check and storage tests.
- The repeat-weekly switch is hidden (the field is still saved).
- Push token registered on signup, sign-in and restored sessions.
- Maps fallback when there is no Maps key.
- Build settings: R8 minify and shrink for release, Hermes (the default), and unused storage/media/overlay permissions blocked.
- expo-doctor fixed except for the Metro `disableHierarchicalLookup` warning. That setting is deliberate for the monorepo, so I left it.
- ChatGPT's icons, adaptive icons and splash (#FAF7F1) are wired into both apps.

**UX**
- Shared theme with AA-checked colours.
- Button / skeleton / empty / error / toast kit with haptics.
- Itemised price estimate on Confirm. **Confirm now waits for Firestore.** Before, a failed save still showed "Request sent".
- Status timeline on the request screen. That screen now scrolls (before, buttons could fall off small phones).
- Customer Home has loading, empty and error-with-retry states.
- Provider Home and Job screens show "Estimated earnings", clear empty states and failure alerts, and a "request was just taken" message.
- In-app Privacy, Terms and Delete links (customer Home footer).
- 48dp touch targets and `accessibilityRole` on all Pressables.

**Performance**: memoised list rows, FlatList tuning, and the sorted list is memoised.

**Security**: the new Firestore rules only allow writing exact "erased" values. 70 rules tests pass.

## 4. Test results

| Command | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm test` | 28/28 pass |
| `npm run test:rules` (Firestore and Storage emulators) | 70/70 pass |
| `npx eslint . --no-cache`, both apps | 0 errors (a few warnings) |
| `expo export` Android, both apps | pass |

**Bundle size** (Hermes `.hbc`, before = `main`): customer 4.91 MB, provider 4.93 MB. After: customer 4.96 MB, provider 4.96 MB (about 1% larger, from the new screens and UI kit).

## 5. Decisions I made without you, and what is blocked

- **Codex hit its usage limit.** It built and I reviewed Phases 0 and 1. The cross-checks never ran. **Phase 2 and the later work are reviewed only by me, with no second model.** Please ask Codex to run the cross-check on `git diff main..overnight/2026-11-08` when it's back. The Phase 3 security review was **not done**.
- **Firebase is deployed** (2026-11-10) using `raanjith004@gmail.com`, the account that owns both projects. I added it to the Firebase CLI through Chrome. Firestore rules are on TEST and PROD, Storage rules on TEST, legal pages on PROD Hosting. Both projects are in `asia-south1`, and PROD already had Email/Password sign-in on.
- **PROD Storage is not set up** (needs Blaze; see section 1).
- **Earnings share set to 100%** (it was 80%) to match your "no commission during early access" sentence. Change `CAREGIVER_EARNINGS_RATE` in `packages/shared/pricing.ts` if you want otherwise.
- **Retention text** now says: bookings are kept while the account is active; deletion removes open bookings and anonymizes completed ones. No purge job.
- **The 30 MB video limit** may be tight for 1-minute videos on some phones. Test it.
- The `Toast` component is built but unused. Other screens still have their older button styles.
- Not done from the brief: `getItemLayout`, lazy-loading, and screen-by-screen Button swaps.

## 6. ONLY YOU CAN DO (launch day, in order)

1. Install both APKs and run the phone test (section 2). Tell me about any crash before uploading.
2. Pay for the Play developer account and complete identity verification (see `handoff/chatgpt/morning-checklist.md`).
3. Create both apps in Play Console and upload the two AABs to a closed-testing track.
4. Store listings: text in `docs/launch/store-listing-*.md`, feature graphics and icons in `handoff/chatgpt/assets/`, phone screenshots from the APKs.
5. Data safety form from `docs/launch/data-safety.md`. Privacy URL and Delete-account URL are in section 0.
6. App access (test logins for reviewers), content rating, 18+ audience.
7. Closed test: 20-25 testers, at least 12 opted in for 14 days (`docs/launch/tester-kit.md`). Approve caregiver testers by setting `verificationStatus = verified` in Firestore.
8. Before real caregivers sign up in production: Blaze plan and Storage on PROD (section 1).
9. Optional before launch: Google Maps key, then rebuild.

## 7. Next-sprint backlog

| Item | Effort |
|---|---|
| Codex cross-check and security review of this branch | S |
| Crash reporting (E2); update Data safety when added | S |
| Recurring weekly bookings, then un-hide the switch | L |
| Customer cancellation and "job unavailable" explanations for providers | M |
| Earnings breakdown per job | M |
| Human support channel / "Get help" | M |
| Video compression to avoid the 30 MB limit | M |
| Cloud Functions work (Blaze plan): push notifications, a data-purge job if wanted | M |
| Chat, payments, live tracking (deliberately not started) | L |
