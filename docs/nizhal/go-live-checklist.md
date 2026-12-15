# Nizhal: from your laptop to real users

Written 2026-12-15 for Workshop 3, "Validate Your Agent with Real Users"
(Wed 16 Dec, 4:30 to 7:00 PM IST). Nizhal is merged into `main`. Nothing is
deployed yet.

## Ready now, no keys and no cost

| What | Command | Time |
|---|---|---|
| Story demo (fall in Tamil, ₹460 approval, duplicate not rerun) | `npm run nizhal:demo` | 1 min |
| Full local test: real callables, real rules, sign in as the family | `npm run nizhal:check` | 3 min |

Both use scripted replies, because no Claude key is set. `nizhal:check` needs
Java 21 for the emulators. The line "Unable to access secret environment
variables" in its output is expected; it means scripted replies. To try real
Claude replies locally, put `ANTHROPIC_API_KEY=<your key>` in
`functions/.secret.local` (git ignores it).

`nizhal:check` was run on 2026-12-15 against the two callables and passed:
calm check-in green, Tamil fall red with an alert, the family reads both
through `firestore.rules`, and an approved ₹460 visit becomes a booking that
caregivers can see. The Firestore triggers could not be loaded in Claude's
cloud machine (its network blocks one emulator call), so run it once on your
laptop before the workshop.

## Your steps to put it on real phones, in order

Everything below is on the **test** project (`care-app-bd8e4`), never prod.

| # | Step | How | Your time |
|---|---|---|---|
| 1 | Pull `main` | `git checkout main && git pull && npm install` | 5 min |
| 2 | Turn on Blaze for the test project | Firebase console → Usage and billing → Blaze. Add a budget alert (for example ₹500). This spends money only past the free quota. | 10 min |
| 3 | Get a Claude API key | console.anthropic.com → add a little credit → API keys → create one. Paid usage. | 10 min |
| 4 | Store the key as a secret | `npx firebase login`, then `cd functions && npx firebase functions:secrets:set ANTHROPIC_API_KEY --project test` and paste the key | 5 min |
| 5 | Decide App Check (see below) | Your call | 2 min |
| 6 | Deploy rules and functions | `npm run deploy:rules:test`, then `npx firebase deploy --only functions -P test` (the first deploy turns on Google APIs and is slow) | 15 to 20 min |
| 7 | Seed your family account | Sign up in the customer app (test build), copy your uid from Firebase Auth, then follow step 3 of "Run it against Firebase" in `README.md` | 15 min |
| 8 | Build the tester APK | `cd apps/customer && eas build --profile preview --platform android`, share the install link | 30 min, mostly waiting |
| 9 | Try it yourself on a phone | Home → "Nizhal: today's check-in" | 10 min |

About 2 hours of your time in total, most of it waiting on deploys and the
build. Push notifications (FCM key, row B3 in `STATUS.md`) are not needed for
the workshop.

## The App Check decision (step 5)

The callables refuse any call without an App Check token, and the apps don't
send one yet. Until that changes, Nizhal works on the emulators but a real
phone gets "unauthenticated".

1. **Switch it off on the test project only.** A small code change that
   Claude can make once you say yes: production keeps App Check on. Fastest
   way to real phones by tomorrow. Anyone with your test app's config could
   call the test callables, so keep the budget alert on.
2. **Set up App Check properly (Play Integrity).** Needs a native module,
   `app.json` changes (AGENTS.md wants your yes for those), registering the
   app's SHA-256 in Firebase and a new build. Half a day or more, so after the
   workshop.
