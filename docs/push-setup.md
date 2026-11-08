# Push notification setup

Complete these steps for both Firebase environments and both EAS apps before testing remote notifications:

1. **Enable Blaze billing** on the Firebase projects used by the Customer and Provider apps. Firebase Cloud Functions deployment requires the Blaze plan.
2. **Link each app to an EAS project.** From `apps/customer` and `apps/provider`, run `eas init` if that app is not already linked. Put the resulting project ID in that app's `app.json` under `expo.extra.eas.projectId`; the app reads it to request its Expo push token.
3. **Add Android FCM credentials to EAS.** In Firebase Console, create/download an FCM v1 service account key for each Firebase project. From each app directory, run `eas credentials --platform android` and add the Google service account key for that app's EAS project. Keep the key private.
4. **Deploy the Cloud Functions.** From the repository root, select the intended Firebase project and deploy:

   ```sh
   firebase use <test-or-production-project-alias>
   firebase deploy --only functions
   ```

   Run the deploy once per Firebase environment. The command builds the TypeScript functions before deployment.

Push permission is requested after signup on a physical device. Android remote push notifications require an EAS development or production build; Expo Go does not support remote push notifications on Android.
