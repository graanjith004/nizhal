import type { ConfigContext, ExpoConfig } from "expo/config";

// Wraps app.json. EXPO_PUBLIC_APP_ENV is set per build profile in eas.json
// (and by the root "…:prod" npm scripts); it also picks the Firebase project
// in packages/shared/firebaseEnv.ts. Test builds get their own name and
// package id so they install side by side with the Play Store app and can
// never be mistaken for it.
const IS_PRODUCTION = process.env.EXPO_PUBLIC_APP_ENV === "production";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_PRODUCTION ? config.name! : `${config.name} (Test)`,
  slug: config.slug!,
  ios: {
    ...config.ios,
    bundleIdentifier: IS_PRODUCTION ? config.ios?.bundleIdentifier : `${config.ios?.bundleIdentifier}.test`,
  },
  android: {
    ...config.android,
    package: IS_PRODUCTION ? config.android?.package : `${config.android?.package}.test`,
  },
  extra: {
    ...config.extra,
    appEnv: IS_PRODUCTION ? "production" : "test",
  },
});
