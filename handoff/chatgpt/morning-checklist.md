# CareConnect morning checklist

## Install an APK on an Android phone

An APK can be installed directly. An AAB cannot; upload the AAB to a Play testing track and install through the Play opt-in link.

1. Transfer the APK to the phone using a trusted method, then open it from **Files/Downloads** (or the browser that downloaded it).
2. If Android blocks the install, open **Settings → Apps → Special app access → Install unknown apps**. Select the app used to open the APK (for example, Files or Chrome) and turn on **Allow from this source**. Menu wording varies by Android version and phone maker.
3. Return to the APK and tap **Install**. Open the app and confirm it launches.
4. Turn **Allow from this source** off again after installation if you do not need it.

Official Android help: [Install apps from other sources](https://support.google.com/android/thread/387729614/package-installer-do-not-install-app-please-help?hl=en).

## 15-minute smoke test

Have one customer account, one caregiver account, and a test request ready. Use test data only.

- [ ] **0–2 min — Install and launch:** open both apps, check the right app name/icon, and note any crash or blank screen.
- [ ] **2–4 min — Sign-in and permissions:** complete the test login; check location permission is requested only when needed and the map pin can be moved.
- [ ] **4–7 min — Customer booking:** choose each care type quickly; choose a duration; enter the address; confirm the pin and typed address agree.
- [ ] **7–9 min — Confirm screen:** check care, date/time, duration, address, and price breakdown. Confirm it says payment goes directly to the caregiver by cash/UPI and the app does not collect payment.
- [ ] **9–11 min — Provider discovery:** go online/offline; check a job card shows care type, schedule, distance, duration, and estimated earnings before accepting.
- [ ] **11–13 min — Job lifecycle:** accept the test request and move through accepted → on the way → arrived → in progress → completed. Check the customer timeline updates and the call action appears only after acceptance.
- [ ] **13–15 min — Finish and recover:** submit a rating; check provider earnings/settings; test one validation error and retry. Confirm errors explain how to recover.

Do not place a real emergency call to test SOS. Use a documented test mode or verify its screen without sending a live alert. Record the phone model, Android version, app version, steps, and a screenshot for each issue.

## New personal Google Play developer account and closed test

For a new personal account, plan for Google identity checks and Play’s closed-testing requirement before production. The $25 registration fee is one-time; the local-currency charge depends on payment options shown to you. Google may require a real, non-rooted Android 10+ phone to verify device access through the Play Console mobile app.

1. **Create the developer account:** sign in at [Play Console](https://play.google.com/console/), confirm you are 18+, accept the Developer Distribution Agreement, choose **Personal**, enter the legal/contact details requested, complete identity verification, and pay the one-time US$25 fee.
2. **Verify your device:** install the Play Console mobile app on a physical, non-rooted Android 10+ phone. Sign in as the account owner and complete the device-verification task if Play Console shows it.
3. **Create each app entry:** create a separate Play Console app for CareConnect Customer and CareConnect Provider. Set the permanent package name, default language, app name, free/paid status, contact email, and required declarations. Package names cannot be changed or reused after creation.
4. **Prepare the store listing:** add descriptions, screenshots, app icon, feature graphic, and contact details that match the shipped app. Use separate, accurate listing content for each sibling app.
5. **Add a privacy policy URL:** provide a public, active, non-PDF webpage and link it in Play Console and inside each app. Make sure it accurately describes data collection, use, sharing, retention/deletion, and contact details.
6. **Complete App content declarations:** fill out Data safety based on the actual app and every SDK/service; complete the content-rating questionnaire; declare the target audience (18+ only if the apps are genuinely intended for adults); and complete ads and other prompted declarations.
7. **Provide app access for review:** if sign-in gates any screens, supply reusable working customer and caregiver test credentials plus role-specific steps. Do not rely on an OTP or password that expires or only works on your phone.
8. **Upload the AAB to Closed testing:** create the closed-testing track, upload the signed Android App Bundle, add testers using an email list or Google Group, and roll out the test. A direct APK is useful for a quick smoke test but does not replace the AAB Play test.
9. **Invite testers:** share the Play opt-in link and install instructions. Ask at least 12 testers to opt in through Google Play and remain opted in continuously for 14 days. Invite a few extra testers as a buffer and monitor the count; someone who opts out and back in restarts their qualifying 14 days.
10. **Apply for production access:** once the criteria are met, use the Play Console dashboard to answer questions about the app, test, and production readiness. Google may require more testing; the 14 days do not guarantee approval.

Repeat the app setup, declarations, closed-test release, and production-access process for each app as required by the Console. Keep the two apps' listings, test accounts, privacy disclosures, and review credentials clearly labeled.

### Official Google references

- [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435)
- [Required information to create a developer account](https://support.google.com/googleplay/android-developer/answer/13628312)
- [Device verification for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14316361)
- [Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152)
- [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469)
- [User Data and privacy policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- [App access instructions](https://support.google.com/googleplay/android-developer/answer/15748846)
- [Content ratings](https://support.google.com/googleplay/android-developer/answer/9898843)
- [Target audience and app content](https://support.google.com/googleplay/android-developer/answer/9867159)
- [Closed testing requirements for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
