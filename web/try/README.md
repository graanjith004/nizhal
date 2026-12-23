# Try Nizhal (judge page)

A single web page where anyone can try the Nizhal check-in agent with no login,
no server and no API key. Built for the Create AI Agents Championship, where
judges need a link they can open until the end of the championship.

## What is real and what is simulated

| Part | On this page |
| --- | --- |
| Danger-word scan (English, Tamil script, Tanglish) | Real: `functions/src/agent/redFlags.ts` |
| Validation, policy check against the care plan, spending limit, quiet hours | Real: `checkIn.ts`, `validate.ts`, `policy.ts` |
| Approvals and the append-only action log (no action runs twice) | Real: `checkIn.ts` with `memoryStore.ts` |
| Parent, family and clock | Simulated, labelled: Amma, Ravi, and a morning / afternoon / evening picker |
| The model | Scripted replies (`scriptedModel.ts`) for typed messages; one sample uses a labelled stand-in for a Claude proposal (same as `scripts/nizhal-screen.ts`) |
| Booking after Approve | Recorded only; the live app does it in `nizhalDecideApproval` |

Nothing is sent or stored: it all runs in the visitor's browser.

## Files

- `src/session.ts`: the simulated family, wired to the real agent core. Tested in `tests/unit/nizhal/tryPage.test.ts`.
- `src/main.ts`: the page's DOM code (text set with `textContent` only).
- `index.template.html`: markup and styles (colours from `packages/shared/theme.ts`).
- `build.mjs`: bundles everything into `public/index.html`, one self-contained file (about 30 KB).
- `public/index.html`: the built page, committed so hosting needs no build step.

## Build

From the repo root: `node web/try/build.mjs` (fetches a pinned esbuild with npx the first time).

## Hosting (owner's step, not done)

`public/index.html` is a plain static file, so any static host works:

- **Firebase Hosting:** copy it to `hosting/public/try/index.html` and run the existing hosting deploy. It would then live next to the legal pages.
- **GitHub Pages:** publish a branch or folder that holds only this file, then turn on Pages in the repo settings.

After it's live, open the link in a private window on a phone and a laptop before putting it in the Submit form.
