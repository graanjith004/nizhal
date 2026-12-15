# Nizhal: Firestore rules

Raanjith approved these on 2026-12-15, and they are in `firestore.rules` on
`feat/nizhal-agent-mvp` (the block headed "Nizhal care agent", after
`openJobs`). They are not deployed: that happens after the merge.

## What it does

| Collection | Who can read | Who can write |
|---|---|---|
| `careCircles/{circleId}` | members of that circle | server only |
| `parents/{parentId}` and its `days/`, `tasks/` | members of the parent's circle | server only |
| `carePlans/{parentId}` | members of the parent's circle | server only |
| `agentActions/{id}` | members of the circle | server only (append-only log) |
| `approvals/{id}` | members of the circle | server only (Approve / Not now go through `nizhalDecideApproval`) |
| `alerts/{id}` | members of the circle | server only |
| `rateLimits/{uid}` | nobody | server only |

Membership comes from a custom claim on the user's Auth token,
`nizhalCircles: { "<circleId>": "admin" | "member" }`. Only an admin script
(see `scripts/seed-nizhal-demo.mjs`) sets it; a user can't set their own.
After a claim changes, the user's app must refresh its token (sign out and in,
or `getIdToken(true)`).

`parentCircle()` costs one extra document read per rule check on `days`,
`tasks` and `carePlans`.

## Tests

`tests/nizhal.rules.test.mjs` checks the block against the emulator and is part
of `npm run test:rules`, which now runs its files one at a time (they share one
emulator). On 2026-12-15 the whole run passed 130 of 130, including all 60
Nizhal tests.

## To deploy, after the merge

Deploy to the test project first: `npm run deploy:rules:test`.
