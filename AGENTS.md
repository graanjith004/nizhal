# AGENTS.md — CareConnect (care-app)

Instructions for coding agents (Codex, Claude Code, etc.). `CLAUDE.md` just imports this file, so keep everything here.

## Ground rules (read first)

- **Do not edit `packages/shared/firestore.ts`, `firestore.rules`, or any `app.json` file.** Put new shared functions in **new files** under `packages/shared/` and export them from `packages/shared/index.ts`.
- Several agents work on this repo in parallel, each on its own branch. Stay on your branch, keep changes scoped to your task, and don't reformat or move files you aren't changing.
- Never commit secrets (`.env*.local`, keystores, service-account JSON). The Firebase **web** config in `packages/shared/firebaseEnv.ts` is public by design. Security comes from Auth plus the rules files, not from hiding those values.
- Expo has changed a lot between versions. This project is on **Expo SDK 57**. Check the versioned docs at https://docs.expo.dev/versions/v57.0.0/ before using any Expo API.

## Orchestrator / Codex workflow (applies to Claude and Codex equally)

- **Docs:** the separate files in `docs/launch/` (indexed by `docs/launch/INDEX.md`) are the only official versions of launch documents. Never create a duplicate, copy, or "consolidated" version elsewhere (`CARECONNECT_WORK_CONSOLIDATED.md` is not an official source). Edit the Markdown in `docs/launch/`, never generated HTML.
- **Branches:** Codex works only on its own branch `codex/<task>` and never commits to `main` or to Claude's branch. Claude reviews and merges. Nothing merges to `main` without the Head's (Raanjith's) explicit "approved".
- **Forbidden for Codex:** `firestore.rules`, any `app.json`, and any file Claude is editing for the same task (the task brief lists allowed and forbidden files; stay inside it).
- **Never** publish, submit to Play Console, spend money, or delete files without the Head's explicit yes.
- **Done criteria for every task:** `npx tsc --noEmit` (both apps), lint, and `npm test` pass, plus the task-specific checks in the brief.

## What this is

CareConnect is a home-care booking marketplace (India, prices in ₹). It has two apps on one Firebase backend:

- **Customer app**: book care (companion, medication, or appointment support), see the price estimate, track the request, and contact the assigned caregiver.
- **Provider (caregiver) app**: go online or offline, browse and accept matching jobs, step through the job (`accepted → on_the_way → arrived → in_progress → completed`), and see earnings, settings, verification (KYC) and SOS.

Stack: Expo SDK 57, expo-router, React Native 0.86, React 19, Redux Toolkit, Firebase (Auth, Firestore, Storage, Cloud Functions), TypeScript.

## Monorepo layout (npm workspaces)

| Path | Package name | What |
|---|---|---|
| `apps/customer` | `customer` | Customer app. Android id `com.careconnect.customer` |
| `apps/provider` | `provider` | Caregiver app. Android id `com.careconnect.provider` |
| `packages/shared` | `@care-connect/shared` | Code both apps import: types, Firestore access, auth, pricing, validation, geo, ratings, notifications |
| `functions` | `care-connect-functions` | Firebase Cloud Functions (Node 22, separate install, not a workspace) |
| `tests` | — | Firestore rules tests (`firestore.rules.test.mjs`) |
| `docs` | — | Feature notes (push setup, ratings rules) |

Inside each app:
- `app/` holds the expo-router screens (file-based routes).
- `components/`, `hooks/`, `store/` (Redux slices) and `utils/` hold supporting code.
- Platform splits use `.native.tsx` / `.web.tsx` files, for example the map components, because `react-native-maps` doesn't work on web.
- `app.config.ts` wraps `app.json`. When `EXPO_PUBLIC_APP_ENV` isn't `production`, it renames the app to "… (Test)" and appends `.test` to the package id.

Environments (`packages/shared/firebaseEnv.ts`): `EXPO_PUBLIC_APP_ENV=production` uses the live project `careconnect-prod-ed63b`. Anything else uses the test project `care-app-bd8e4`. Always develop against **test**.

## Running

Install once from the repo root with `npm install`. Then start each app **from the repo root** in its own terminal:

```bash
npm run customer   # customer app, Metro on port 8081
npm run provider   # provider app, Metro on port 8082
npm run dev        # both in one terminal
npm run customer:web / provider:web   # web versions on 8081 / 8082
```

- Do **not** run `npx expo start` from the repo root. The root has no `main` entry, so it fails with `Unable to resolve "../../App"`. Either use the npm scripts or run it from inside `apps/<app>`.
- Expo Go on the device must match SDK 57.
- VS Code: **Terminal → Run Build Task** (`Ctrl+Shift+B`) runs "Start both apps" from `.vscode/tasks.json`.
- Rules tests: `npm run test:rules`, which needs the Firebase CLI and its emulator.

## Shared validation rules

Every free-text field must go through `sanitizeFreeText(value, FIELD_LIMITS.<field>)` from `@care-connect/shared`. Apply it **both** where the user types the value **and** where it's written to Firestore. Checking in only one place is how values that were "validated in the UI but stored raw" get in.

- `sanitizeFreeText(input, maxLength)` removes `<` and `>`, trims, and cuts the text to `maxLength`.
- `FIELD_LIMITS`: `name` 80, `address` 300, `area` 60, `notes` 500, `addressLabel` 40. If you add a new field, add its limit here instead of hard-coding a number.
- Duration values must pass `isValidDurationValue()`: a whole number from 1 to 999.
- Treat route params as untrusted. Re-validate them on the screen that does the write (for example `confirm.tsx`).

## Coding conventions

- TypeScript everywhere, and both apps must pass `npx tsc --noEmit`. Import shared code as `@care-connect/shared`. Import within an app via the `@/` alias.
- Reads and writes to Firestore go through the shared package. Screens don't call the Firestore SDK directly.
- Do status changes that could race (for example two caregivers accepting the same job) in Firestore **transactions**.
- Data model types live in `packages/shared/types.ts`. Optional or newer fields must cope with old documents that don't have them: use `?? default` and never assume a field exists.
- Real-time data comes from `onSnapshot` listeners in hooks (`useSyncRequests`, `useSyncJobs`) that feed Redux. Use memoized selectors (`useMemo` / `createSelector`).
- Don't add a native dependency unless it works in Expo Go, or flag it clearly if it needs a dev build. Use `npx expo install` to get versions that match the SDK.
- Errors: show users a clear message and log the details. Don't swallow errors silently.
- Match the comment density of the code around you. Comments should say *why*, not *what*.
- Keep `STATUS.md` (progress log) and `PLAYSTORE_LAUNCH.md` (launch checklist) up to date when you finish something they track.
