# Google Play launch requirements

## Personal developer account setup

### Takeaway
A new personal Play Console account costs US$25 once, requires identity and contact verification, and must verify access to a physical Android device before its apps can be published. For the two CareConnect Android apps, plan a separate Play Console app entry and setup flow for each package.

### Cited Findings
- Google says the account owner must be at least 18, accept the Developer Distribution Agreement, pay the one-time US$25 registration fee, and complete identity verification. Google may request a government ID and a credit/debit card under the same legal name; invalid details can forfeit the fee. Accepted payment methods vary by location. [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435)
- For a personal account, the developer profile collects a developer name, legal name and address from the linked Google Payments profile, contact email and phone, and developer email. Legal identity details must be verified before publishing. [Required information to create a Play Console developer account](https://support.google.com/googleplay/android-developer/answer/13628312)
- New personal-account owners must verify access to a real Android phone with the Play Console mobile app. Google says the physical device must be non-rooted and Android 10 or newer; verification is done by signing in as the account owner and following the Play Console Home task. [Device verification requirements for new developer accounts](https://support.google.com/googleplay/android-developer/answer/14316361)
- Google’s 2026 Android developer-verification rollout began enforcement on Sep 30, 2026 in Brazil, Indonesia, Singapore, and Thailand, with global rollout planned for 2027. Google says Play Console apps are automatically registered for eligible existing apps and new app package names are auto-registered at creation. India is not listed among the initial four enforcement countries. [Android developer verification timeline](https://developer.android.com/developer-verification)
- The separate Android Developer Console is for apps distributed exclusively outside Google Play; a Play-distributed app should use Play Console. [Android developer verification: Register on Google Play Console](https://developer.android.com/developer-verification/guides/google-play-console)

### Inferences
- Start account setup early: account identity checks and device verification are prerequisites that can add time before a release. This does not replace the later closed-test requirement.
- The requested US$25 is not a fixed INR amount in the cited guidance; the charged local-currency equivalent and accepted card types can depend on location.
- Because CareConnect distributes through Google Play, the new Android Developer Console is not an alternate route for these apps. No separate package-registration task is called out for India in the current rollout notice; check Play Console Home for any account-specific prompt.

### Gaps
- Google’s help pages do not promise a fixed turnaround for identity verification in every country or account case.
- I did not find official wording establishing a fixed INR conversion or an India-specific card list for the registration fee.

## App setup, declarations, and store listing

### Takeaway
Create each app entry with its permanent package name, then complete the dashboard’s store-listing and App content tasks. Both apps need a privacy-policy URL, accurate Data safety and content-rating declarations, suitable target-age declarations, and working reviewer access instructions when sign-in gates features.

### Cited Findings
- Creating an app requires the listing name, package name, default language, app/game and free/paid choices, contact email, policy/export-law declarations, and acceptance of Play App Signing terms. Package names are unique and cannot be deleted or reused. Google Play uses Android App Bundles to generate optimized APKs. [Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152)
- Google requires every app to complete the Data safety form, including apps distributed on closed testing tracks. An app active only on internal testing is exempt. The developer is responsible for accurate disclosures, including collection and sharing through third-party SDKs; the completed information appears on the store listing. [Provide information for Google Play’s Data safety section](https://support.google.com/googleplay/android-developer/answer/10787469)
- Google Play requires a privacy policy for every app. The policy must be active, publicly accessible, non-geofenced, not a PDF, non-editable, and linked in Play Console and within the app. It must describe data access, collection, use, sharing, security, contact, and retention/deletion. [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- Apps with login-restricted content must provide reusable, working sign-in details and any instructions needed to review all functionality; credentials must work regardless of reviewer location and avoid an OTP or expiring-password roadblock. [Requirements for providing sign-in details for review](https://support.google.com/googleplay/android-developer/answer/15748846)
- Every app needs a content rating based on the Play Console questionnaire. It is separate from target-audience selection and must be updated if app content changes. [Content Ratings](https://support.google.com/googleplay/android-developer/answer/9898843)
- New apps must declare their target age group. Target-audience selections should only include ages for which the app was designed and is appropriate. The Play Console workflow requires ad declaration, reviewer access details, and privacy policy before the Target audience and content section. [Manage target audience and app content settings](https://support.google.com/googleplay/android-developer/answer/9867159)
- Google recommends an accurate listing, including screenshots and images that reflect current functionality. [Helpful tips for publishing on Google Play](https://support.google.com/googleplay/android-developer/answer/15191715)

### Inferences
- For this product, set the age target to 18+ only if both the customer and provider apps are truly designed for adults and not intended for minors; don’t select 18+ merely as a way to hide the apps from younger users. The final selection should match actual audience and legal use.
- Treat the customer app and provider app as two separate declarations: each has its own package, listing, content rating, Data safety form, privacy-policy link, sign-in details, and release track.
- Before completing Data safety, inventory both apps’ code and every SDK/service (including Firebase, maps, location, phone/contact, notifications, and analytics if present). The app descriptions supplied for this task are not enough to safely decide every field in the form.
- Reviewer access should include working customer and caregiver test accounts, any role-specific steps, and a safe way to view gated booking, status, and earnings screens. Avoid relying on an OTP to a private phone number.

### Gaps
- Exact field names or dashboard ordering may vary as Play Console changes; follow the live dashboard and the linked official help pages.
- This note does not determine CareConnect’s final Data safety answers or content-rating result; those require review of the shipped app and all SDK behavior.

## Closed testing and production access

### Takeaway
A new personal account created after Nov 13, 2023 must complete a closed test with at least 12 testers continuously opted in for 14 consecutive days before applying for production access. The 14-day test is not a promise of release: Google still reviews the production-access application and may require more testing.

### Cited Findings
- New personal accounts must have a closed test with a minimum of 12 testers opted in continuously for at least 14 days. After meeting the criteria, the developer applies for production access in Play Console and answers questions about the app, testing, and readiness. [App testing requirements for new personal developer accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
- If a tester opts out and later opts back in, that tester’s qualifying 14 days restart; the 12 testers must be continuously opted in during the preceding 14 days when the developer applies. Google may require additional testing for too few testers or insufficient engagement. [App testing requirements for new personal developer accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
- Closed testing starts after app setup. Testers can be added through an email list or Google Group; the Play Console provides a shareable opt-in link. Google recommends starting with internal testing for rapid early feedback, but internal testing does not replace the required closed test. [Set up an open, closed, or internal test](https://support.google.com/googleplay/android-developer/answer/9845334)
- Play Console uses Android App Bundles to generate device-specific APKs. The account/app dashboard guides setup, release, testing, and production stages. [Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152)
- Google’s device-verification step for new personal developer accounts is in addition to the tester rule: verify a non-rooted physical Android 10+ device using the Play Console mobile app before publishing. [Device verification requirements](https://support.google.com/googleplay/android-developer/answer/14316361)

### Inferences
- For a morning checklist, count 14 full consecutive days from when at least 12 testers have successfully opted in. Ask a few extra testers to join as a buffer, then monitor the opt-in count and tester engagement throughout the period.
- Upload the signed AAB to the closed-testing track, add tester emails or a Google Group, publish the test, and send testers the opt-in link. Confirm that testers opted in through Google Play; merely sending an APK or invitation is not equivalent.
- The account-creation fee, app review, closed testing, and production-access approval are separate steps. Budget time for the 14-day minimum plus Google review.

### Gaps
- Google does not state a guaranteed review time for each production-access application; the page says review can take seven days or less but may take longer.
- The 12-tester requirement applies to new personal accounts created after Nov 13, 2023; older personal accounts and organization accounts are outside this specific requirement.

