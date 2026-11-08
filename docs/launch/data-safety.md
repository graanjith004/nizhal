# Play Console: Data safety answers

These answers are based on the code and the resolved Android configuration. I checked the permissions with `npx expo config --type introspect`, which runs the same config step EAS builds use. Check them again if a new feature, SDK or permission is added.

## Android permissions in the builds

| Permission | Customer | Provider | Why |
|---|---|---|---|
| `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` | ✓ | ✓ | Customer: "Use my current location" when booking. Provider: one GPS reading when going online. |
| `ACCESS_BACKGROUND_LOCATION` | ✗ | ✗ | Not requested. `isAndroidBackgroundLocationEnabled: false` in both `app.json` files. |
| `RECORD_AUDIO` | ✗ | ✓ | Sound for the 1-minute intro video (`expo-image-picker`). |
| `CAMERA` | ? | ? | Not in the config output. `expo-image-picker` opens the phone's camera app for the selfie, intro video and ID photo; check the built AAB for whether its library manifest adds this permission. |
| `POST_NOTIFICATIONS` | ✓ | ✓ | Push notifications, only if the user allows them. Added by `expo-notifications`' library manifest at build time. |
| `INTERNET`, `VIBRATE` | ✓ | ✓ | Standard. |
| `READ/WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` | ✓ | ✓ | Added by Expo by default and not used by our code. You can block them with `android.blockedPermissions` before release. |

**Location is foreground only in both apps.** Answer "No" to background location everywhere in Play Console.

## Overview questions

| Question | Answer |
|---|---|
| Does the app collect or share any of the required user data types? | Yes |
| Is all user data encrypted in transit? | Yes. All traffic goes to Firebase and Expo over HTTPS. |
| Do you provide a way for users to request that their data is deleted? | **Yes.** In the app (customer: Home → Delete my account; provider: Settings → Delete my account) and on the web at `https://careconnect-prod-ed63b.web.app/account-deletion` (email request, works without the app). Use that URL in the Play Console "Delete account URL" field. |
| Data shared with third parties? | No. Firebase, Expo push and Google Maps act as **service providers**. Sharing with the other person on a booking is something the user starts and expects, so it's exempt from "sharing". |

## Customer app: data collected

| Data type (Play category) | Collected | Required or optional | Purpose |
|---|---|---|---|
| Name (Personal info) | ✓ | Required | App functionality, account management |
| Email address (Personal info) | ✓ | Required | Account management |
| Phone number (Personal info) | ✓ | Required | App functionality: the caregiver calls the customer |
| Address (Personal info) | ✓ | Required | App functionality: where care happens |
| Precise location | ✓ | Optional | App functionality: the map pin for the care address |
| Approximate location | ✓ | Optional | App functionality: rounded to about 1 km so caregivers can see distance before accepting |
| Health info | ✓ | Optional | App functionality: care type (for example Medication Support) and care notes can describe health needs |
| Other user-generated content (App activity) | ✓ | Optional | Care notes and rating comments |
| Other actions (App activity) | ✓ | Required | Booking history and status, ratings given |
| Device or other IDs | ✓ | Optional | Push-notification token |

## Provider app: data collected

| Data type (Play category) | Collected | Required or optional | Purpose |
|---|---|---|---|
| Name, Email address, Phone number (Personal info) | ✓ | Required | Account management, app functionality |
| Other info (Personal info): government ID number | ✓ | Required to get approved | Fraud prevention, security and compliance: caregiver approval |
| Photos | ✓ | Required to get approved | Selfie and photo of the government ID |
| Videos | ✓ | Required to get approved | 1-minute intro video (includes audio) |
| Precise location | ✓ | Optional (needed to go online) | App functionality: distance to jobs |
| Phone number of an emergency contact (Personal info, other info) | ✓ | Optional | App functionality: SOS button |
| Other user-generated content (App activity) | ✓ | Optional | Cancellation reasons, rating comments |
| Other actions (App activity) | ✓ | Required | Accepted jobs, job status, ratings |
| Device or other IDs | ✓ | Optional | Push-notification token |

Not collected by either app: financial or payment info, contacts, SMS or call logs, web browsing, installed apps, files and docs, calendar, crash logs and diagnostics (there's no crash-reporting SDK yet), and advertising IDs.

## Before you submit

- Confirm the final permission list from the real build, because library manifests add some permissions only at build time: `aapt dump permissions <app>.aab`, or open the AAB in Android Studio → Merged Manifest.
- If you add Crashlytics or Sentry later, add "Crash logs" and "Diagnostics".
- Make sure the privacy policy URL you enter in Play Console is the hosted `privacy.html` (see STATUS.md, hosting).
