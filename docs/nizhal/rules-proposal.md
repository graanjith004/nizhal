# Nizhal: proposed Firestore rules

`firestore.rules` is not changed on this branch (AGENTS.md). This is the
proposal to review. Nothing here is live until Raanjith approves it, it is
merged into `firestore.rules`, and the rules are deployed.

The block to add is in [`rules-proposal.rules`](./rules-proposal.rules). It
goes inside `match /databases/{database}/documents { ... }`, after the
`openJobs` block.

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

`tests/nizhal.rules.test.mjs` loads today's `firestore.rules`, splices this
block in, and checks it against the emulator. It does not edit any file.

```
firebase emulators:exec --only firestore --project demo-careconnect "node --test tests/nizhal.rules.test.mjs"
```

On 2026-12-15 it passed 60 of 60 in the emulator, and the existing
`tests/firestore.rules.test.mjs` still passed 65 of 65. Run the two files
separately: both clear the same emulator, so running them in one `node --test`
call makes them interfere.

## To adopt it

1. Paste `rules-proposal.rules` into `firestore.rules` after `openJobs`.
2. Run `npm run test:rules` and the Nizhal rules test above.
3. Deploy to the test project: `npm run deploy:rules:test`.
