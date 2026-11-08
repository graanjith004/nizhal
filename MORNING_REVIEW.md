# Morning review: overnight run 2026-11-08

Branch `overnight/2026-11-08`, pushed to GitHub, **not merged to main**. **The run stopped early because my usage limit ran out.** Phases 3 and 4 were not done.

## 0. Public URLs (NOT LIVE YET)

The legal pages are built but not deployed (see Blocked). Once deployed:
- Privacy: https://careconnect-prod-ed63b.web.app/privacy
- Terms: https://careconnect-prod-ed63b.web.app/terms
- Account deletion: https://careconnect-prod-ed63b.web.app/account-deletion

## 1. Download links

**None.** No EAS builds were run (0 of the 4 allowed). EAS is linked and logged in. Commands to run yourself:

```
cd apps/customer && npx eas-cli build -p android --profile preview      # APK, test Firebase
cd apps/provider && npx eas-cli build -p android --profile preview
cd apps/customer && npx eas-cli build -p android --profile production   # AAB for Play
cd apps/provider && npx eas-cli build -p android --profile production
```
Note: with no `GOOGLE_MAPS_API_KEY` set in EAS, the apps show the address plus an "Open in Google Maps" link instead of a map. That is intended.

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
| `expo export` Android | not rerun after the UI work (run it before building) |

**Bundle size** (Hermes `.hbc`, before = `main`): customer 4.91 MB, provider 4.93 MB. The "after" figures were **not measured**.

## 5. Decisions I made without you, and what is blocked

- **Codex hit its usage limit.** It built and I reviewed Phases 0 and 1. The cross-checks never ran. **Phase 2 and the later work are reviewed only by me, with no second model.** Please ask Codex to run the cross-check on `git diff main..overnight/2026-11-08` when it's back. The Phase 3 security review was **not done**.
- **Firebase deploys are blocked.** `rangith92@gmail.com` is logged in to the CLI but sees no projects, and gets a 403 on `care-app-bd8e4`. The projects must belong to another Google account. Run `npx firebase login --reauth` with the owning account, then:
  ```
  npm run test:rules
  npx firebase deploy --only firestore:rules,storage -P test
  npx firebase deploy --only firestore:rules,storage -P prod
  npm run deploy:legal
  ```
  Deploy the rules **before** testing caregiver deletion. Without them it fails.
- **`[Firebase region]` is still a placeholder.** Your line was a template, and I couldn't look it up because of the 403. The legal deploy refuses until it's filled in `docs/launch/privacy-policy.md`.
- **Earnings share set to 100%** (it was 80%) to match your "no commission during early access" sentence. Change `CAREGIVER_EARNINGS_RATE` in `packages/shared/pricing.ts` if you want otherwise.
- **Retention text** now says: bookings are kept while the account is active; deletion removes open bookings and anonymizes completed ones. No purge job.
- **The 30 MB video limit** may be tight for 1-minute videos on some phones. Test it.
- The `Toast` component is built but unused. Other screens still have their older button styles.
- Not done from the brief: the pin-adjustment hint text, `getItemLayout`, lazy-loading, and screen-by-screen Button swaps.

## 6. ONLY YOU CAN DO (launch day, in order)

1. Log in to Firebase with the owning account, then deploy the rules and legal pages (section 5). Fill in `[Firebase region]` first.
2. Enable Email/Password sign-in on the prod project.
3. Create the Google Maps key and set `GOOGLE_MAPS_API_KEY` as an EAS env variable. Then run the 4 builds from section 1.
4. Pay for the Play developer account and complete identity verification (see `handoff/chatgpt/morning-checklist.md`).
5. Create both apps in Play Console, add the store listings (`docs/launch/store-listing-*.md`, plus ChatGPT's feature graphics in `handoff/chatgpt/assets/`), and fill the Data safety form (`docs/launch/data-safety.md`; deletion URL above).
6. Add app-access test logins, the content rating and the 18+ audience.
7. Closed test: recruit 20–25 testers (at least 12 opted in for 14 days) using `docs/launch/tester-kit.md`. Approve caregiver testers by setting `verificationStatus = verified` in Firestore.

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
