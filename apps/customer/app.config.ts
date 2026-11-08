import type { ConfigContext, ExpoConfig } from "expo/config";

// Wraps app.json. EXPO_PUBLIC_APP_ENV is set per build profile in eas.json
// (and by the root "…:prod" npm scripts); it also picks the Firebase project
// in packages/shared/firebaseEnv.ts. Test builds get their own name and
// package id so they install side by side with the Play Store app and can
// never be mistaken for it.
const IS_PRODUCTION = process.env.EXPO_PUBLIC_APP_ENV === "production";

// Google Maps key for the native map views. Never commit it: set
// GOOGLE_MAPS_API_KEY as an EAS environment variable (and in your shell for
// local dev builds). Expo Go has its own key, so it isn't needed there.
// Restrict the key in Google Cloud to both package ids this config produces
// (com.careconnect.<app> and com.careconnect.<app>.test) plus their SHA-1s.
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_PRODUCTION ? config.name! : `${config.name} (Test)`,
  slug: config.slug!,
  ios: {
    ...config.ios,
    bundleIdentifier: IS_PRODUCTION ? config.ios?.bundleIdentifier : `${config.ios?.bundleIdentifier}.test`,
    ...(GOOGLE_MAPS_API_KEY && { config: { ...config.ios?.config, googleMapsApiKey: GOOGLE_MAPS_API_KEY } }),
  },
  android: {
    ...config.android,
    package: IS_PRODUCTION ? config.android?.package : `${config.android?.package}.test`,
    ...(GOOGLE_MAPS_API_KEY && {
      config: { ...config.android?.config, googleMaps: { apiKey: GOOGLE_MAPS_API_KEY } },
    }),
  },
  extra: {
    ...config.extra,
    appEnv: IS_PRODUCTION ? "production" : "test",
    // Lets the app fall back to "address + Open in Google Maps" instead of a
    // blank map when a build was made without the key (never the key itself).
    mapsKeyConfigured: Boolean(GOOGLE_MAPS_API_KEY),
  },
});