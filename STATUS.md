# CareConnect — Launch Status

Last update: **2026-11-10**, branch `overnight/2026-11-08` (see `MORNING_REVIEW.md` for build links and the launch-day checklist). Status: ✅ done · 🟡 partly done · ⬜ not started. The launch documents are listed in [`docs/launch/INDEX.md`](docs/launch/INDEX.md). Earlier session logs are in git history (`git log -- STATUS.md`).

## ONLY YOU CAN DO (in this order)

1. **Approve the merges.** `claude/auth-rules` and `feat/production-firebase` are clean but not in `main`, and AGENTS.md says nothing merges without your "approved". Also review this branch, `qa/launch-audit`: it edits `firestore.rules` and both `app.json` files, which AGENTS.md's ground rules otherwise forbid, so they need your sign-off. And decide whether Claude may fix the 2 type errors in the protected `packages/shared/firestore.ts` (row D1).
2. **Log in to the Firebase CLI** by running `npx firebase login` once. Claude can then deploy the rules (row A3) and the legal pages (row A6) after you say yes.
3. **Production Firebase project (`careconnect-prod-ed63b`):** turn on Authentication → Email/Password. The test project already has it.
4. **Google Maps API key:** in Google Cloud (billing must be on), create the key and restrict it to `com.careconnect.customer`, `com.careconnect.provider`, the two `.test` package ids, and their SHA-1 fingerprints. Store it as the EAS environment variable `GOOGLE_MAPS_API_KEY`. Never put it in git.
5. **Expo / EAS account:** run `npm i -g eas-cli`, then `eas login` and `eas init` in each app. This puts the EAS project ID in config, which push notifications and builds both need.
6. **Firebase Blaze plan** (pay-as-you-go) on both projects, needed for Cloud Functions and push. Then create the FCM service-account key and run `eas credentials` (see `docs/push-setup.md`).
7. **Fill in the legal placeholders**, then tell Claude to publish:
   - Privacy policy: `[Effective Date]`, `[Owner Name]`, `[Grievance Officer Name]`, `[Contact Email]`, `[Address]`, `[Firebase region]`, `[backup period]`, `[account deletion link]`, `[response time, e.g. 30]`.
   - Terms: the same owner/contact/date fields, plus the commission sentence and `[liability cap]`.
   - Have Indian counsel review both.
   - Deploying is blocked until every placeholder is filled.
8. **Google Play developer account:** pay the $25 fee and complete identity verification. Choose a personal or organisation account; an organisation account skips the 12-tester rule.
9. **Play Console, for each app:** create the app, store listing (`docs/launch/store-listing-*.md`), Data safety (`docs/launch/data-safety.md`), content rating, 18+ target audience, the privacy-policy URL, App access (give reviewers a test login), and the Health apps declaration.
10. **Closed test:** recruit 20–25 testers (Google requires at least 12 opted in for 14 continuous days) using `docs/launch/tester-kit.md`. **Approve each caregiver tester** in Firestore: set `caregivers/{uid}.verificationStatus` to `verified`.
11. **Real app icons, splash screens and Play screenshots.** The apps still use the Expo template images.

## Nizhal MVP (merged into `main` 2026-12-15, PR #1)

The SafeCare AI care agent for the Dubai AI Agents Championship (deadline 4 Jan 2027). Details in [`docs/nizhal/README.md`](docs/nizhal/README.md).

| Item | Status | Evidence | Next action | Owner |
|---|---|---|---|---|
| Agent core: danger words, policy, approvals, idempotent action log, scripted fallback | ✅ | `functions/src/agent/`; `npm test` → 126/126 | — | Claude Code |
| Firebase layer: `nizhalCheckIn`, `nizhalDecideApproval`, `transitionJob`, geohash matching | ✅ | `functions/src/agent/firebase/`; `npx tsc --noEmit` in `functions/` clean, builds and exports all 7 functions (2026-12-15) | — | Claude Code |
| Local demo with no keys | ✅ | `npm run nizhal:demo` | — | — |
| End-to-end emulator check | 🟡 | `npm run nizhal:check`: callables + rules + auth pass (2026-12-15, callables only; triggers blocked by the cloud machine's network) | Run once on your laptop before the workshop | Me |
| Family screen in the customer app | 🟡 | `apps/customer/app/nizhal/index.tsx`; `npm run typecheck` and `npm run lint` pass for both apps (2026-12-15); not tried on a phone | Try it on a phone once the rules are deployed | Me |
| Firestore rules for Nizhal | 🟡 | Approved and added to `firestore.rules` (2026-12-15), see `docs/nizhal/rules.md`; `npm run test:rules` → 130/130 | Deploy to the test project: `docs/nizhal/go-live-checklist.md` step 6 | Me |
| Claude API key | ⬜ | Scripted replies until set | `firebase functions:secrets:set ANTHROPIC_API_KEY` | Me |
| App Check | ⬜ | Callables enforce it; apps don't register it yet, so real phones are refused | Decide: `docs/nizhal/go-live-checklist.md` step 5 | Me |
| Deploy functions | ⬜ | Needs Blaze (row B3) | — | Me |
| Merge to `main` | ✅ | PR #1 merged 2026-12-15 after your "Merge it" | — | — |

## Audit table

| # | Item | Status | Evidence (file or command) | Next action | Owner |
|---|---|---|---|---|---|
| 0 | Launch docs: one copy each, under `docs/launch/` | ✅ | `docs/launch/INDEX.md` plus 7 documents. The consolidated file (a duplicate, never committed) was split into these and deleted; its code appendix duplicated real source files. | — | Claude Code |
| A1 | Both apps boot (8081 / 8082); expo-location + react-native-maps in both | ✅ | Run from VS Code → Android bundles served 200 for both; `npx expo export --platform android` (see D5). Provider was missing `expo-location` in its package.json, so a release build would have crashed when going online. Fixed (`~57.0.23`). | — | Claude Code |
| A2 | Real Firebase Auth instead of dummy ids, both apps | ✅ | `packages/shared/auth.ts`: **Email/Password** (better than Anonymous: works across devices). The uid is the id in `users/`, `caregivers/` and `ownerId`. Enabled on the test project. | Enable Email/Password on prod (Me #3) | Me |
| A3 | Firestore + Storage rules | 🟡 | `npm run test:rules` → **70/70** (Firestore + Storage emulators). Deployed 2026-11-10: Firestore rules to TEST and PROD, Storage rules to TEST. Storage rules now limit images to 5 MB, video to 30 MB, with content-type and file-name checks. **Open:** PROD has no Storage bucket; Firebase requires the Blaze plan to create one, so caregiver photo/video/ID uploads fail in the production app until then. | Upgrade PROD to Blaze, click Get started in Storage, then `npx firebase deploy --only storage -P prod --account raanjith004@gmail.com` | Me |
| A4 | Maps key from env, no placeholder | ✅ | Both `app.config.ts` read `GOOGLE_MAPS_API_KEY`. `YOUR_GOOGLE_MAPS_API_KEY` was removed from both `app.json`; a search finds none left. The introspected config shows the key injected. | Create the key (Me #4) | Me |
| A5 | eas.json preview + production; versionCode | ✅ | `apps/*/eas.json`: the `test` profile was renamed to `preview` (APK, test Firebase); `production` builds an AAB with `autoIncrement` and `appVersionSource: remote`, so EAS manages versionCode. | `eas init` (Me #5) | Me |
| A6 | Privacy policy + terms hosted | ✅ | Live since 2026-11-10: `https://careconnect-prod-ed63b.web.app/privacy`, `/terms`, `/account-deletion` (all return 200). Every placeholder filled. Linked from inside both apps. | Have Indian counsel review | Me |
| A7 | Play Console steps | ⬜ | Nothing created yet. Ready: listings, data safety, tester kit, legal drafts. | Me #8–#10 | Me |
| A8 | Tester count rule | ✅ | No file said "20 testers" (no `claude/roadmap.md` exists). `tester-kit.md` now says: 12 opted in for 14 continuous days is the minimum, 20–25 is the target. | — | — |
| A9 | **Account deletion (Play requirement)** | ✅ | `packages/shared/accountDeletion.ts`; customer Home → Delete my account, provider Settings → Delete my account; web page `/account-deletion`. Refuses during an active job, cancels pending bookings, anonymizes completed ones, deletes files + profile + login. Rules tests cover it. | Test once on a phone | Me |
| B1 | Ratings | ✅ | `packages/shared/ratings.ts`; UI in customer request detail, provider job detail and earnings; rules and tests (A3). **Fixed:** the customer's view of a caregiver's average used a query the rules must refuse. New `subscribeToCaregiverReviews()`. | — | Claude Code |
| B2 | Web map split | ✅ | `LocationPicker`, `RequestLocationMap`, `JobLocationMap` each have `.native` and `.web` versions; `npx expo export --platform web` exits 0 for both apps. | — | — |
| B3 | Push notifications | 🟡 | Token is now registered on signup, sign-in and restored sessions (`apps/*/lib/pushRegistration.ts`); EAS project IDs are set. Cloud Functions still not deployed (needs Blaze + FCM key). | Blaze plan, FCM key, then deploy functions | Me → Claude Code |
| B4 | Tests for pricing + validation | ✅ | `tests/unit/*.test.ts`; `npm test` → **17/17 pass** (Node's built-in runner, no new dependency). | — | Claude Code |
| B5 | Review of the auth/rules work | 🟡 | No earlier review record was in the repo, so this audit is the review. Found and fixed: ratings rules, ratings read query, provider expo-location, "always" location wording. Still open: storage limits (A3), deletion (A9). | See A3, A9 | Claude Code |
| B6 | Branches / merges | ✅ | `overnight/2026-11-08` merged into `main` (fast-forward) and pushed on 2026-11-11, after your "approved". The four builds match this code. | — | — |
| C1 | Privacy policy + terms match the code, DPDP basics | ✅ | `docs/launch/privacy-policy.md`, `terms.md`. Now list what the code really stores: email, name, phone, address, map pin, care notes, ID number, selfie, intro video, ID photo, emergency phone, one GPS reading on going online, push token, ratings. Expo push and Google Maps are named as processors. Covers consent, rights (including nominee and the Data Protection Board), retention, grievance officer, breach notice. | Fill placeholders (Me #7) | Me |
| C2 | Store listings: no "verified/background-checked" claims; length limits | ✅ | `store-listing-*.md`. Removed "verified caregivers", "trained" and "repeat weekly" (the repeat flag doesn't create new bookings). Script check: names 21/20, short descriptions ≤80, full ≤1406 of 4000. **Also fixed in the app:** the Companion Care note claimed approval "with government support"; it now states what the rules enforce (`packages/shared/pricing.ts`). | — | Claude Code |
| C3 | Data safety matches permissions | ✅ | `docs/launch/data-safety.md` from `npx expo config --type introspect`: foreground fine/coarse location only, mic for the intro video (provider), no background location (now explicitly off). Customer "Always" location wording replaced with when-in-use. | Check the final list from the AAB; optionally block the unused storage/overlay permissions | Me / Claude Code |
| C4 | Tester kit, recruitment, FAQ match the app | ✅ | `tester-kit.md`, `caregiver-recruitment-faq.md`. Removed "send a message" (there's no chat) and "service area" (none exists); added cash/UPI, cancel with reason, SOS, approval step, 20–25 testers. | Fill links and dates | Me |
| D1 | Typecheck (both apps, shared, functions) | ✅ | Fixed and approved 2026-11-08: a type-only cast in `packages/shared/firestore.ts` (`readLocalFileBytes`); `npm run typecheck` exits 0, `functions` clean, `npm test` 17/17, Android export OK for both apps. Codex cross-check: no open issues. | — | — |
| D2 | Lint | ✅ | `npx eslint . --no-cache` in both apps: **0 errors** (10 + 1 warnings). The earlier `expo lint` errors were a stale cache. | Clean up the warnings later | Codex |
| D3 | Unit tests | ✅ | `npm test` → 17/17 | — | — |
| D4 | Rules tests | ✅ | `npm run test:rules` → 130/130 on `main` with the Nizhal rules (2026-12-15) | — | — |
| D5 | Android + web bundles | ✅ | `npx expo export --platform android` and `--platform web` for both apps (see this commit's audit run) | — | — |
| E1 | App icons / splash / screenshots | 🟡 | Brand icon, adaptive icon and splash wired into both apps (`assets/images/cc-*.png`). Feature graphics are in `handoff/chatgpt/assets/`. Play screenshots still to take. | Take phone screenshots from the APKs | Me |
| E2 | Crash reporting | ⬜ | No Crashlytics or Sentry | Add after launch blockers; update data safety then | Claude Code |
| E3 | Recurring weekly bookings | ✅ | Switch hidden for v1; `repeatWeekly` is still stored (always false). | Build properly next sprint | Claude Code |
