# Nizhal: the SafeCare AI care agent (MVP)

Nizhal ("shade" in Tamil) checks in with an elderly parent once or more a day,
keeps the family told, and acts inside limits the family sets. This is the
build for the Dubai Chamber "Create AI Agents Championship" entry, on branch
`feat/nizhal-agent-mvp`. Nothing here is deployed.

## The daily check-in flow

1. The parent (or a family member on their behalf) sends a message in the
   customer app's **Nizhal** screen. It calls the `nizhalCheckIn` callable.
2. **Danger words first.** `functions/src/agent/redFlags.ts` scans the message
   for falls, chest pain, breathing trouble, fainting, bleeding, confusion or a
   call for help, in English, romanized Tamil and Tamil script. A match skips
   the model entirely: the family gets an urgent push, the day turns red, and
   Nizhal tells the parent the family is being told.
3. **The model proposes, the code decides.** Otherwise the message goes to
   Claude (`claude-haiku-5-5`) with a cached system prompt and strict tools:
   `logCheckIn`, `remindMedicine`, `scheduleCallback`, `escalateToFamily`,
   `bookCaregiverVisit`, `updateCarePlan`. The model sees only the parent's
   first name.
4. Each proposed tool call is **validated** (`validate.ts`), then checked by
   the **policy** (`policy.ts`) against the care plan: tools the family
   allowed, the spending limit (₹300 a visit by default), and quiet hours
   (21:00 to 07:00). The answer is allow, needs approval, or deny.
5. Allowed actions run and go into the append-only `agentActions` log, keyed
   `parentId:tool:date:slot`, so a retried check-in never books or reminds
   twice. Anything over a limit becomes an **approval** the family answers
   with Approve or Not now (`nizhalDecideApproval`).
6. The day record (`parents/{id}/days/{date}`) shows green, amber or red and
   a one-line summary on the family's screen.
7. If the model is slow (8 seconds), errors, refuses, or has failed 3 times
   in a row (circuit open for 60 seconds), the scripted replies in
   `scriptedModel.ts` take over, so the parent always gets an answer.

A booked visit writes `requests/{id}` and `openJobs/{id}` in the same shape the
customer app uses, with `bookedBy: "nizhal"`, so the existing caregiver
matching and push trigger pick it up. Caregiver matching now uses geohash
cells (`geohash.ts`, `matchingTrigger.ts`) and picks the best 3 by distance,
rating and acceptance (`matching.ts`, `topK.ts`).

## Try it now, with no keys and no cloud

```
npm run nizhal:demo   # one simulated day for "Amma", printed step by step
npm test              # 126 unit tests, including 40 danger-word golden cases
```

The demo runs the real check-in code against an in-memory store: a calm
morning (green), an afternoon where the model proposes a 6 hour visit costing
₹460 (over the ₹300 limit, so it waits for approval: amber), and an evening
fall reported in Tamil (red, no model call), plus a retried message that does
not act twice.

## Run it against Firebase (test project only)

Not tried against a real Firebase project yet (the emulator check passes). Steps:

1. `npm install` at the repo root (it installs `functions/` too, as a workspace).
2. Sign up a family account in the customer app (test project).
3. Seed the demo family and give that account the circle claim:
   `cd functions && GOOGLE_APPLICATION_CREDENTIALS=<test service account> node ../scripts/seed-nizhal-demo.mjs <uid>`
   The script refuses to run against production.
4. Deploy the rules (`docs/nizhal/rules.md`) to the test project so the screen
   can read the day record and approvals.
5. Start the emulators: `npx firebase emulators:start --only auth,functions,firestore`.
   The emulator still asks for an App Check token but doesn't verify its
   signature; `scripts/nizhal-emulator-check.mjs` shows how to send one.

For the end-to-end local test (`npm run nizhal:check`) and the steps to put
Nizhal in front of real users, see [`go-live-checklist.md`](go-live-checklist.md).

## Turning on Claude

Until a key is set, every check-in uses the scripted replies. When Raanjith
is ready (this uses paid API credit):

```
cd functions
npx firebase functions:secrets:set ANTHROPIC_API_KEY --project test
```

Get the key from the Claude Console (console.anthropic.com). Never put it in
git or in the app. Deploying functions needs the Blaze plan, and the deploy
asks for the secret if it isn't set.

## Who can see what

Family roles come from a custom claim on the Auth token:
`nizhalCircles: { "<circleId>": "admin" | "member" }`. Only admins decide
approvals. The callables check the claim; the rules let circle
members read their parent's data and nobody but the server write it.

## Files

- `functions/src/agent/`: the agent core (pure TypeScript, unit tested).
- `functions/src/agent/firebase/`: callables, Firestore store, Claude adapter, push, matching trigger.
- `packages/shared/nizhal.ts`: app helpers for the callables and live day record.
- `apps/customer/app/nizhal/index.tsx`: the family's Nizhal screen (Home → "Nizhal: today's check-in").
- `scripts/nizhal-demo.ts`, `scripts/seed-nizhal-demo.mjs`: local demo and test-project seed.
- `docs/nizhal/rules.md`, `tests/nizhal.rules.test.mjs`: the Nizhal rules and their tests.
- `docs/nizhal/approval-needed.md`: changes left out until Raanjith approves them.

## Mentor practice

`redFlags.ts`, `rateLimit.ts`, `topK.ts`, `geohash.ts` and `jobStateMachine.ts`
are each small, standalone and covered by their own test file under
`tests/unit/nizhal/`. Each has a "Raanjith: mentor challenge" comment: rewrite
it yourself and the tests tell you when it's right.
