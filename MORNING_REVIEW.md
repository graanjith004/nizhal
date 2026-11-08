# Morning review: overnight run 2026-11-08 (DRAFT, being filled in during the night)

Branch: `overnight/2026-11-08` (pushed after every task, NOT merged to main).

## Decisions made without you (running log)

- **Codex's earlier cross-check never returned** (the background run died silently). I re-ran the loop for the redesigned deletion and asked for a fresh cross-check.
- **Account deletion redesigned**, per your 0.2 brief: completed jobs are now **kept and anonymized** instead of deleted. Customer → name "Deleted user", phone/address/notes erased, map pin removed. Caregiver → name "Deleted caregiver", phone erased. Never-accepted cancelled bookings are deleted. New Firestore rules allow exactly those erased values and nothing else (5 new rules tests).
- **Ratings are kept**, unchanged. They store only stars, a ≤300-character comment, the job id and the two internal account ids, with no names or phones. They can't be edited or deleted by anyone (existing rule). This is stated in the app, the deletion page and the privacy policy.
- **Push token**: it lives on `users/{uid}` / `caregivers/{uid}` (written by the `savePushToken` Cloud Function), so deleting the profile doc removes it. No separate collection exists.
- **Forgot password**: the delete screens have a "Forgot your password?" button that emails a reset link. Someone who has uninstalled the app uses the web page (email request).
- **Upload limits**: images ≤ 5 MB, video ≤ 30 MB, enforced in `storage.rules` and pre-checked in the app with a friendly message. **Risk:** many Android phones record about 1 MB per second at full quality, so a full 1-minute intro video can exceed 30 MB. The app then asks for a shorter video (about 30 seconds). Please test this on your phone. If it's annoying, we'll lower the in-app limit to 30 s or add compression next sprint.
- **Legal placeholders**: I filled in every value you gave (owner, grievance officer, email, address, effective date 9 Nov 2026, 30 days, deletion link). Four placeholders were **not** in your list, so the legal deploy is skipped (see Blocked): `[Firebase region]`, `[backup period]` (privacy), the commission sentence and `[liability cap]` (terms).
- **Privacy policy vs code mismatch (not fixed, flagged)**: the policy says bookings are kept "up to 90 days after it ends", but nothing purges them automatically. That needs a scheduled Cloud Function, and Cloud Functions need the Blaze plan. Either edit that sentence or enable Blaze, then I'll add the purge job.

## Blocked / skipped

- **Firebase deploys (rules + legal pages): BLOCKED.** The Firebase CLI isn't logged in on this PC (`npx firebase login:list` → "No authorized accounts"), and no `FIREBASE_TOKEN` is set. Run `npx firebase login` once and then tell me "deploy", or run the commands below yourself.
