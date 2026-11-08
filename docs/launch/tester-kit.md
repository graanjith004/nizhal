# Closed-testing kit

**Google's rule:** for a new personal developer account, at least **12 testers must stay opted in for 14 continuous days** in a closed test before you can apply for production. **We aim for 20–25 testers** so that a few dropping out doesn't restart the 14-day clock. Run one closed test for each app.

## Before you invite anyone

- Upload a build of each app to a **Closed testing** track and copy the two opt-in links.
- The two apps share one test backend, so put customer testers and caregiver testers in the same test window.
- **Caregiver testers can't see jobs until you approve them.** After a tester uploads their selfie, video and ID, open Firebase Console → Firestore → `caregivers/{their uid}` and set `verificationStatus` to `verified`.
- Agree the test bookings in advance (who books, when and where). **Never** let a test booking send a real caregiver to a real patient's home.
- Push notifications only work once the Cloud Functions are deployed (see `docs/push-setup.md`). Until then, testers have to open the app to see status changes.

## WhatsApp invitation

**English**

> Hi! I'm inviting a small group to test **CareConnect** before it launches on Google Play.
>
> Testing the family (customer) app? Join here: **[Customer Play testing link]**
> Testing the caregiver app? Join here: **[Provider Play testing link]**
>
> Open your link, tap "Become a tester", then install the app from the Play Store. Please **stay opted in and keep the app installed for 14 days in a row: [start date] to [end date]**. I'll send one small task each day. Thank you!

**தமிழ்**

> வணக்கம்! **CareConnect** செயலியை Google Play-ல் பொதுவாக வெளியிடுவதற்கு முன், ஒரு சிறிய குழுவுடன் தனிப்பட்ட முறையில் சோதிக்கிறோம்.
>
> Customer app-ஐ சோதிக்க: **[Customer Play testing link]**
> Caregiver app-ஐ சோதிக்க: **[Provider Play testing link]**
>
> உங்களுக்கான link-ஐ திறந்து test-ல் சேர்ந்து, Play Store-லிருந்து app-ஐ install செய்யுங்கள். **[தொடக்க தேதி] முதல் [முடிவு தேதி] வரை தொடர்ந்து 14 நாட்கள்** test-ல் சேர்ந்தபடியே இருந்து app-ஐ uninstall செய்யாமல் வைத்திருக்கவும். தினமும் ஒரு சின்ன task அனுப்புகிறேன். உதவுவதற்கு நன்றி!

## 14-day task schedule

Every task below matches a screen that exists in the current build.

| Day | Customer app | Caregiver app |
|---|---|---|
| 1 | Install, create an account (email and password, name, phone) | Install, create an account, choose the care types you offer |
| 2 | Look at the three care types and their descriptions | Upload your selfie, 1-minute intro video and ID (Settings / Verify) |
| 3 | Try a booking: pick the care type, duration and start time and check the price estimate. Don't submit yet | Wait for approval, then check Settings shows "Approved" |
| 4 | Pin your location on the map ("Use my current location") | Save an emergency contact number in Settings |
| 5 | Submit the arranged test booking | Go online and look at Available Jobs (area, distance, earnings) |
| 6 | Edit the pending booking (change the time or notes) | Accept the arranged test job |
| 7 | Check you can see the caregiver's name and the call button | Tap "Get Directions" and the call button (you don't have to place the call) |
| 8 | Follow the status as the caregiver updates it | Mark On the way, then Arrived, then Care in progress |
| 9 | Add 1 extra hour to the booking | Mark Completed and check the job under My Jobs → Completed |
| 10 | Rate the caregiver (stars and a short comment) | Rate the customer, then open Earnings |
| 11 | Make a second test booking and cancel it | Accept a second test job, then cancel it with a reason |
| 12 | Check that cancelled booking shows as Cancelled | Open the SOS button and check the options it shows (**don't call 112**) |
| 13 | Close the app completely and reopen it: are you still signed in, and are your bookings still there? | Go offline, then online again |
| 14 | Fill in the feedback form | Fill in the feedback form |

**Payment:** testing involves no payment. In the live app, customers pay the caregiver directly by cash or UPI, and CareConnect doesn't handle payment.

## Reminders

- **Day 3:** "Thanks for joining! Please stay opted in. Today's task: …"
- **Day 7:** "Halfway there, thank you! Please keep the app installed until [end date]. Today's task: …"
- **Day 12:** "Only a few days left! Here's the feedback form for day 14: [feedback link]"

Send each reminder in English and Tamil, in the same style as the invitation.

## Feedback form questions

1. Which app did you test? (Customer / Caregiver)
2. Which task or screen gave you trouble?
3. What was confusing or hard to do?
4. Did you see an error or anything unexpected? What were you doing at the time?
5. What one change would make the app better?
6. Please don't include real patients' health details or anyone's ID numbers in your answers.
