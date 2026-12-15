# Nizhal: changes that need Raanjith's approval

These were left out of the Nizhal merge (PR #1, merged 2026-12-15) on purpose, because AGENTS.md
puts them behind an explicit "approved".

1. **Firestore rules.** Approved and added to `firestore.rules` on
   2026-12-15 (see `rules.md`). Not deployed yet.

2. **Job status through `transitionJob`.** Both apps still write
   `requests/{id}.status` directly (`packages/shared/firestore.ts`, which this
   branch doesn't touch). Switching them to the `transitionJob` callable would
   make the state machine the only way to move a job, and then the client-side
   status rules in `firestore.rules` could be removed. That means editing
   `packages/shared/firestore.ts` (forbidden without approval) and the rules.

3. **App Check.** The callables are deployed with `enforceAppCheck: true`, as
   the build spec asks. The apps don't register App Check yet, so calls from a
   real phone will be refused until App Check (Play Integrity on Android) is
   set up. That needs native config in `app.json`, which this branch doesn't
   touch. The Functions emulator accepts an unsigned App Check token, so local
   testing works (`npm run nizhal:check`). Options for the workshop are in
   `go-live-checklist.md`.

4. **Deploying functions.** Needs the Blaze plan on the Firebase project.

5. **The Claude API key.** Set it as a Functions secret (see README). Until it
   is set, every check-in uses the scripted replies.
