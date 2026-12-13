# Nizhal: changes that need Raanjith's approval

These were left out of `feat/nizhal-agent-mvp` on purpose, because AGENTS.md
puts them behind an explicit "approved".

1. **Firestore rules.** Add the Nizhal block from `rules-proposal.rules` to
   `firestore.rules`. Until then the app's Nizhal screen can't read the day
   record or approvals (default deny), though the callables still work.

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
   touch. The Functions emulator does not enforce App Check, so local testing
   works.

4. **Deploying functions.** Needs the Blaze plan on the Firebase project.

5. **The Claude API key.** Set it as a Functions secret (see README). Until it
   is set, every check-in uses the scripted replies.
